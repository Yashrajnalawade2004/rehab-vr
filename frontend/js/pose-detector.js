/**
 * RehabVR — Pose Detector Module
 *
 * Initializes MediaPipe Pose via CDN, starts the webcam stream, extracts
 * 33 landmarks per frame, and draws a skeleton overlay on a canvas element.
 *
 * Dependencies (loaded via CDN in index.html):
 *   - @mediapipe/pose
 *   - @mediapipe/camera_utils
 *   - @mediapipe/drawing_utils
 */

/* global Pose, Camera, drawConnectors, drawLandmarks, POSE_CONNECTIONS */

/**
 * Start pose detection on the given video element and draw results on the
 * given canvas element.  The onResults callback is invoked on every frame
 * with the normalised landmarks array (33 entries, each {x, y, z, visibility}).
 *
 * @param {HTMLVideoElement} videoElement  — the <video> element fed by the webcam
 * @param {HTMLCanvasElement} canvasElement — a <canvas> overlaying the video
 * @param {Function} onResults — callback(landmarks: Array<{x,y,z,visibility}>)
 * @returns {{ stop: Function, pose: Pose, camera: Camera }}
 */
function startPoseDetection(videoElement, canvasElement, onResults) {
    const canvasCtx = canvasElement.getContext('2d');

    // ── MediaPipe Pose instance ──────────────────────────────────────────
    const pose = new Pose({
        locateFile: function (file) {
            return 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/' + file;
        }
    });

    pose.setOptions({
        modelComplexity: 1,          // 0 = lite, 1 = full, 2 = heavy
        smoothLandmarks: true,
        enableSegmentation: false,
        smoothSegmentation: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
    });

    // ── Internal results handler ─────────────────────────────────────────
    pose.onResults(function (results) {
        // Resize canvas to match video dimensions
        canvasElement.width = videoElement.videoWidth;
        canvasElement.height = videoElement.videoHeight;

        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

        // Draw the camera frame as background (semi-transparent for overlay feel)
        canvasCtx.drawImage(
            results.image,
            0, 0,
            canvasElement.width,
            canvasElement.height
        );

        if (results.poseLandmarks) {
            // Draw skeleton connectors
            drawConnectors(canvasCtx, results.poseLandmarks, POSE_CONNECTIONS, {
                color: '#00d4ff',
                lineWidth: 3
            });

            // Draw landmark dots
            drawLandmarks(canvasCtx, results.poseLandmarks, {
                color: '#ff2070',
                lineWidth: 1,
                radius: 4,
                fillColor: '#ff2070'
            });

            // Build a plain array copy of the landmarks so downstream code
            // never holds a reference into MediaPipe internals.
            var landmarks = results.poseLandmarks.map(function (lm) {
                return {
                    x: lm.x,
                    y: lm.y,
                    z: lm.z,
                    visibility: lm.visibility
                };
            });

            // Deliver to the application callback
            if (typeof onResults === 'function') {
                onResults(landmarks);
            }
        }

        canvasCtx.restore();
    });

    // ── Camera (webcam) stream ───────────────────────────────────────────
    var camera = new Camera(videoElement, {
        onFrame: async function () {
            await pose.send({ image: videoElement });
        },
        width: 1280,
        height: 720
    });

    camera.start();

    // Return a handle so the caller can stop the loop later
    return {
        stop: function () {
            camera.stop();
        },
        pose: pose,
        camera: camera
    };
}

// ── Module export ────────────────────────────────────────────────────────
// Works as a plain script (global) and as an ES module.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { startPoseDetection: startPoseDetection };
}
