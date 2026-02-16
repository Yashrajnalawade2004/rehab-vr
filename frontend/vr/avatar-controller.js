/* ============================================================
   avatar-controller.js — VR Trainer Avatar Controller
   RehabVR Project
   ============================================================
   Registers the A-Frame component "avatar-controller".
   - Loads a GLB avatar model and plays named animations
   - Falls back to a procedural stick-figure built from
     A-Frame primitives when no model is available
   - Applies hologram shader to all meshes
   - Four exercise routines with full keyframe logic:
       squats, suryanamaskar, knee_rehab, balance
   ============================================================ */

(function () {
  "use strict";

  /* ---------------------------------------------------------- */
  /*  Constants                                                 */
  /* ---------------------------------------------------------- */
  var DEG = Math.PI / 180;

  /* Joint rest positions (local coords, Y-up, facing -Z)
     All values in metres relative to hip center at (0,0,0).
     The full figure stands ~1.7 m tall.                        */
  var REST = {
    head:       { x: 0,    y: 1.55, z: 0 },
    neck:       { x: 0,    y: 1.40, z: 0 },
    spine:      { x: 0,    y: 1.05, z: 0 },
    hip:        { x: 0,    y: 0.90, z: 0 },

    shoulderL:  { x: -0.22, y: 1.38, z: 0 },
    elbowL:     { x: -0.22, y: 1.10, z: 0 },
    handL:      { x: -0.22, y: 0.82, z: 0 },

    shoulderR:  { x: 0.22,  y: 1.38, z: 0 },
    elbowR:     { x: 0.22,  y: 1.10, z: 0 },
    handR:      { x: 0.22,  y: 0.82, z: 0 },

    hipL:       { x: -0.12, y: 0.88, z: 0 },
    kneeL:      { x: -0.12, y: 0.48, z: 0 },
    footL:      { x: -0.12, y: 0.05, z: 0 },

    hipR:       { x: 0.12,  y: 0.88, z: 0 },
    kneeR:      { x: 0.12,  y: 0.48, z: 0 },
    footR:      { x: 0.12,  y: 0.05, z: 0 }
  };

  /* ---------------------------------------------------------- */
  /*  Utility helpers                                           */
  /* ---------------------------------------------------------- */
  function lerp(a, b, t) { return a + (b - a) * t; }

  function lerpPos(a, b, t) {
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
  }

  function cloneJoints(src) {
    var out = {};
    for (var k in src) { out[k] = { x: src[k].x, y: src[k].y, z: src[k].z }; }
    return out;
  }

  function lerpPose(poseA, poseB, t) {
    var out = {};
    for (var k in poseA) {
      out[k] = lerpPos(poseA[k], poseB[k] || poseA[k], t);
    }
    return out;
  }

  /* Smooth ease-in-out */
  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  /* ---------------------------------------------------------- */
  /*  Exercise pose definitions                                 */
  /* ---------------------------------------------------------- */

  /* -- Squats ------------------------------------------------ */
  var squatDown = (function () {
    var p = cloneJoints(REST);
    var drop = 0.30;
    /* Lower the whole body */
    p.head.y   -= drop; p.neck.y   -= drop; p.spine.y -= drop;
    p.hip.y    -= drop;
    p.shoulderL.y -= drop; p.shoulderR.y -= drop;
    p.elbowL.y -= drop; p.elbowR.y -= drop;
    /* Arms forward for balance */
    p.elbowL.z = -0.18; p.handL.y -= drop; p.handL.z = -0.30;
    p.elbowR.z = -0.18; p.handR.y -= drop; p.handR.z = -0.30;
    /* Hips back, knees forward */
    p.hipL.y -= drop; p.hipR.y -= drop;
    p.hipL.z = -0.06; p.hipR.z = -0.06;
    p.kneeL.y -= drop * 0.45; p.kneeL.z = 0.10;
    p.kneeR.y -= drop * 0.45; p.kneeR.z = 0.10;
    /* Feet stay planted */
    return p;
  })();

  function getSquatPose(t) {
    /* t goes 0..1 in a loop; first half = down, second half = up */
    var phase = t < 0.5 ? easeInOut(t * 2) : easeInOut(1 - (t - 0.5) * 2);
    return lerpPose(REST, squatDown, phase);
  }

  /* -- Surya Namaskar (12 simplified key-poses) --------------- */
  var suryaPoses = (function () {
    var poses = [];

    /* Pose 0: Pranamasana — standing, palms together at chest */
    var p0 = cloneJoints(REST);
    p0.elbowL.z = -0.12; p0.handL = { x: -0.04, y: 1.30, z: -0.14 };
    p0.elbowR.z = -0.12; p0.handR = { x:  0.04, y: 1.30, z: -0.14 };
    poses.push(p0);

    /* Pose 1: Hasta Uttanasana — arms up, slight back-bend */
    var p1 = cloneJoints(REST);
    p1.handL = { x: -0.18, y: 1.85, z: -0.08 };
    p1.elbowL = { x: -0.20, y: 1.65, z: -0.04 };
    p1.handR = { x: 0.18, y: 1.85, z: -0.08 };
    p1.elbowR = { x: 0.20, y: 1.65, z: -0.04 };
    p1.spine.z = 0.04;
    poses.push(p1);

    /* Pose 2: Uttanasana — forward fold */
    var p2 = cloneJoints(REST);
    var foldDrop = 0.55;
    p2.head  = { x: 0, y: 0.70, z: -0.22 };
    p2.neck  = { x: 0, y: 0.80, z: -0.18 };
    p2.spine = { x: 0, y: 0.90, z: -0.10 };
    p2.shoulderL = { x: -0.18, y: 0.82, z: -0.14 };
    p2.shoulderR = { x:  0.18, y: 0.82, z: -0.14 };
    p2.elbowL = { x: -0.14, y: 0.50, z: -0.18 };
    p2.elbowR = { x:  0.14, y: 0.50, z: -0.18 };
    p2.handL  = { x: -0.12, y: 0.10, z: -0.06 };
    p2.handR  = { x:  0.12, y: 0.10, z: -0.06 };
    poses.push(p2);

    /* Pose 3: Ashwa Sanchalanasana — low lunge, left leg back */
    var p3 = cloneJoints(REST);
    p3.head = { x: 0, y: 1.30, z: -0.08 };
    p3.neck = { x: 0, y: 1.22, z: -0.06 };
    p3.spine = { x: 0, y: 1.00, z: -0.02 };
    p3.hip   = { x: 0, y: 0.70, z: 0 };
    p3.shoulderL = { x: -0.20, y: 1.14, z: -0.04 };
    p3.shoulderR = { x:  0.20, y: 1.14, z: -0.04 };
    p3.elbowL = { x: -0.18, y: 0.90, z: -0.02 };
    p3.elbowR = { x:  0.18, y: 0.90, z: -0.02 };
    p3.handL  = { x: -0.12, y: 0.10, z: 0.08 };
    p3.handR  = { x:  0.12, y: 0.10, z: 0.08 };
    p3.hipL   = { x: -0.12, y: 0.68, z: 0 };
    p3.kneeL  = { x: -0.12, y: 0.10, z: -0.55 };
    p3.footL  = { x: -0.12, y: 0.05, z: -0.80 };
    p3.hipR   = { x: 0.12, y: 0.68, z: 0 };
    p3.kneeR  = { x: 0.12, y: 0.40, z: 0.15 };
    p3.footR  = { x: 0.12, y: 0.05, z: 0.10 };
    poses.push(p3);

    /* Pose 4: Dandasana — plank */
    var p4 = cloneJoints(REST);
    var plankY = 0.35;
    p4.head  = { x: 0, y: plankY + 0.15, z: -0.55 };
    p4.neck  = { x: 0, y: plankY + 0.12, z: -0.42 };
    p4.spine = { x: 0, y: plankY + 0.05, z: -0.20 };
    p4.hip   = { x: 0, y: plankY, z: 0.10 };
    p4.shoulderL = { x: -0.20, y: plankY + 0.10, z: -0.38 };
    p4.shoulderR = { x:  0.20, y: plankY + 0.10, z: -0.38 };
    p4.elbowL = { x: -0.20, y: 0.10, z: -0.38 };
    p4.elbowR = { x:  0.20, y: 0.10, z: -0.38 };
    p4.handL  = { x: -0.20, y: 0.05, z: -0.44 };
    p4.handR  = { x:  0.20, y: 0.05, z: -0.44 };
    p4.hipL  = { x: -0.12, y: plankY - 0.02, z: 0.12 };
    p4.hipR  = { x:  0.12, y: plankY - 0.02, z: 0.12 };
    p4.kneeL = { x: -0.12, y: plankY - 0.08, z: 0.42 };
    p4.kneeR = { x:  0.12, y: plankY - 0.08, z: 0.42 };
    p4.footL = { x: -0.12, y: 0.05, z: 0.68 };
    p4.footR = { x:  0.12, y: 0.05, z: 0.68 };
    poses.push(p4);

    /* Pose 5: Ashtanga Namaskara — knees-chest-chin */
    var p5 = cloneJoints(p4);
    p5.kneeL.y = 0.05; p5.kneeR.y = 0.05;
    p5.spine.y = 0.18; p5.head.y = 0.12;
    p5.hip.y = 0.38;
    poses.push(p5);

    /* Pose 6: Bhujangasana — cobra */
    var p6 = cloneJoints(REST);
    p6.head  = { x: 0, y: 0.70, z: -0.40 };
    p6.neck  = { x: 0, y: 0.60, z: -0.32 };
    p6.spine = { x: 0, y: 0.40, z: -0.15 };
    p6.hip   = { x: 0, y: 0.12, z: 0.10 };
    p6.shoulderL = { x: -0.20, y: 0.55, z: -0.28 };
    p6.shoulderR = { x:  0.20, y: 0.55, z: -0.28 };
    p6.elbowL = { x: -0.20, y: 0.20, z: -0.22 };
    p6.elbowR = { x:  0.20, y: 0.20, z: -0.22 };
    p6.handL  = { x: -0.20, y: 0.05, z: -0.22 };
    p6.handR  = { x:  0.20, y: 0.05, z: -0.22 };
    p6.hipL  = { x: -0.12, y: 0.10, z: 0.12 };
    p6.hipR  = { x:  0.12, y: 0.10, z: 0.12 };
    p6.kneeL = { x: -0.12, y: 0.06, z: 0.42 };
    p6.kneeR = { x:  0.12, y: 0.06, z: 0.42 };
    p6.footL = { x: -0.12, y: 0.05, z: 0.68 };
    p6.footR = { x:  0.12, y: 0.05, z: 0.68 };
    poses.push(p6);

    /* Pose 7: Adho Mukha Svanasana — downward dog */
    var p7 = cloneJoints(REST);
    p7.head  = { x: 0, y: 0.55, z: -0.38 };
    p7.neck  = { x: 0, y: 0.65, z: -0.32 };
    p7.spine = { x: 0, y: 0.85, z: -0.12 };
    p7.hip   = { x: 0, y: 1.00, z: 0.08 };
    p7.shoulderL = { x: -0.20, y: 0.68, z: -0.28 };
    p7.shoulderR = { x:  0.20, y: 0.68, z: -0.28 };
    p7.elbowL = { x: -0.20, y: 0.30, z: -0.38 };
    p7.elbowR = { x:  0.20, y: 0.30, z: -0.38 };
    p7.handL  = { x: -0.20, y: 0.05, z: -0.48 };
    p7.handR  = { x:  0.20, y: 0.05, z: -0.48 };
    p7.hipL  = { x: -0.12, y: 0.98, z: 0.10 };
    p7.hipR  = { x:  0.12, y: 0.98, z: 0.10 };
    p7.kneeL = { x: -0.12, y: 0.52, z: 0.26 };
    p7.kneeR = { x:  0.12, y: 0.52, z: 0.26 };
    p7.footL = { x: -0.12, y: 0.05, z: 0.42 };
    p7.footR = { x:  0.12, y: 0.05, z: 0.42 };
    poses.push(p7);

    /* Pose 8: Ashwa Sanchalanasana — lunge, right leg back */
    var p8 = cloneJoints(p3);
    /* Swap legs */
    p8.hipL  = p3.hipR;  p8.hipR  = p3.hipL;
    p8.kneeL = p3.kneeR; p8.kneeR = p3.kneeL;
    p8.footL = p3.footR; p8.footR = p3.footL;
    /* Mirror x values */
    p8.hipL.x  = -Math.abs(p8.hipL.x);  p8.hipR.x  = Math.abs(p8.hipR.x);
    p8.kneeL.x = -Math.abs(p8.kneeL.x); p8.kneeR.x = Math.abs(p8.kneeR.x);
    p8.footL.x = -Math.abs(p8.footL.x); p8.footR.x = Math.abs(p8.footR.x);
    poses.push(p8);

    /* Pose 9: Uttanasana — forward fold (repeat) */
    poses.push(cloneJoints(p2));

    /* Pose 10: Hasta Uttanasana — arms up (repeat) */
    poses.push(cloneJoints(p1));

    /* Pose 11: Pranamasana — standing, palms together (repeat) */
    poses.push(cloneJoints(p0));

    return poses;
  })();

  function getSuryaPose(t) {
    /* t: 0..1 over one full cycle of 12 poses */
    var totalPoses = suryaPoses.length;
    var scaledT = t * totalPoses;
    var idx = Math.floor(scaledT) % totalPoses;
    var nextIdx = (idx + 1) % totalPoses;
    var localT = easeInOut(scaledT - Math.floor(scaledT));
    return lerpPose(suryaPoses[idx], suryaPoses[nextIdx], localT);
  }

  /* -- Knee Rehab -------------------------------------------- */
  var kneeExtended = (function () {
    var p = cloneJoints(REST);
    /* Seated position — lower body on "chair" */
    var sitDrop = 0.40;
    p.head.y -= sitDrop; p.neck.y -= sitDrop; p.spine.y -= sitDrop;
    p.hip.y  -= sitDrop;
    p.shoulderL.y -= sitDrop; p.shoulderR.y -= sitDrop;
    p.elbowL.y -= sitDrop; p.elbowR.y -= sitDrop;
    p.handL.y -= sitDrop; p.handR.y -= sitDrop;
    p.hipL.y -= sitDrop; p.hipR.y -= sitDrop;
    /* Thighs roughly horizontal */
    p.kneeL = { x: -0.12, y: 0.48 - sitDrop + 0.04, z: 0.35 };
    p.kneeR = { x:  0.12, y: 0.48 - sitDrop + 0.04, z: 0.35 };
    /* Right leg extended straight */
    p.footR = { x: 0.12, y: 0.48 - sitDrop + 0.04, z: 0.70 };
    /* Left foot down */
    p.footL = { x: -0.12, y: 0.05, z: 0.40 };
    return p;
  })();

  var kneeFlexed = (function () {
    var p = cloneJoints(kneeExtended);
    /* Right foot drops down under the knee */
    p.footR = { x: 0.12, y: 0.05, z: 0.40 };
    return p;
  })();

  function getKneeRehabPose(t) {
    /* Alternate between extension and flexion */
    var phase = t < 0.5 ? easeInOut(t * 2) : easeInOut(1 - (t - 0.5) * 2);
    return lerpPose(kneeFlexed, kneeExtended, phase);
  }

  /* -- Balance ----------------------------------------------- */
  var balanceLeft = (function () {
    var p = cloneJoints(REST);
    /* Shift weight to left foot */
    var shift = 0.10;
    for (var k in p) { p[k].x -= shift; }
    /* Lift right foot slightly */
    p.footR.y = 0.12;
    p.kneeR.y += 0.05;
    /* Arms out for balance */
    p.elbowL = { x: -0.42, y: 1.30, z: 0 };
    p.handL  = { x: -0.62, y: 1.30, z: 0 };
    p.elbowR = { x: 0.22, y: 1.30, z: 0 };
    p.handR  = { x: 0.42, y: 1.30, z: 0 };
    return p;
  })();

  var balanceRight = (function () {
    var p = cloneJoints(REST);
    var shift = 0.10;
    for (var k in p) { p[k].x += shift; }
    p.footL.y = 0.12;
    p.kneeL.y += 0.05;
    p.elbowR = { x: 0.42, y: 1.30, z: 0 };
    p.handR  = { x: 0.62, y: 1.30, z: 0 };
    p.elbowL = { x: -0.22, y: 1.30, z: 0 };
    p.handL  = { x: -0.42, y: 1.30, z: 0 };
    return p;
  })();

  function getBalancePose(t) {
    var phase = t < 0.5 ? easeInOut(t * 2) : easeInOut(1 - (t - 0.5) * 2);
    return lerpPose(balanceLeft, balanceRight, phase);
  }

  /* Pose dispatcher */
  var poseGetters = {
    squats:        getSquatPose,
    suryanamaskar: getSuryaPose,
    knee_rehab:    getKneeRehabPose,
    balance:       getBalancePose
  };

  /* ---------------------------------------------------------- */
  /*  Stick figure builder                                      */
  /* ---------------------------------------------------------- */
  /* We build the figure with raw Three.js objects and store
     references so we can reposition every frame.                */

  var JOINT_RADIUS = 0.028;
  var BONE_RADIUS  = 0.018;

  /* Ordered list of bones: [jointA, jointB] */
  var BONES = [
    ["head",      "neck"],
    ["neck",      "spine"],
    ["spine",     "hip"],
    ["neck",      "shoulderL"],
    ["shoulderL", "elbowL"],
    ["elbowL",    "handL"],
    ["neck",      "shoulderR"],
    ["shoulderR", "elbowR"],
    ["elbowR",    "handR"],
    ["hip",       "hipL"],
    ["hipL",      "kneeL"],
    ["kneeL",     "footL"],
    ["hip",       "hipR"],
    ["hipR",      "kneeR"],
    ["kneeR",     "footR"]
  ];

  function buildStickFigure(hologramMaterial) {
    var group = new THREE.Group();
    group.name = "stickFigure";

    /* Shared geometries */
    var jointGeo = new THREE.SphereGeometry(JOINT_RADIUS, 12, 8);
    var boneGeo  = new THREE.CylinderGeometry(BONE_RADIUS, BONE_RADIUS, 1, 8, 1);
    /* Shift cylinder so origin is at bottom end (easier bone placement) */
    boneGeo.translate(0, 0.5, 0);

    var joints = {};
    var bones  = [];

    /* Create joint spheres */
    for (var jName in REST) {
      var jMesh = new THREE.Mesh(jointGeo, hologramMaterial);
      jMesh.name = jName;
      var r = REST[jName];
      jMesh.position.set(r.x, r.y, r.z);
      group.add(jMesh);
      joints[jName] = jMesh;
    }

    /* Create bone cylinders */
    for (var i = 0; i < BONES.length; i++) {
      var bMesh = new THREE.Mesh(boneGeo, hologramMaterial);
      bMesh.name = "bone_" + BONES[i][0] + "_" + BONES[i][1];
      group.add(bMesh);
      bones.push({ mesh: bMesh, from: BONES[i][0], to: BONES[i][1] });
    }

    return { group: group, joints: joints, bones: bones };
  }

  /* Re-orient a bone cylinder to stretch between two joint positions */
  var _tmpVec = new THREE.Vector3();
  var _upVec  = new THREE.Vector3(0, 1, 0);

  function positionBone(boneMesh, fromPos, toPos) {
    boneMesh.position.set(fromPos.x, fromPos.y, fromPos.z);
    _tmpVec.set(toPos.x - fromPos.x, toPos.y - fromPos.y, toPos.z - fromPos.z);
    var len = _tmpVec.length();
    boneMesh.scale.set(1, len, 1);
    if (len > 0.0001) {
      _tmpVec.normalize();
      boneMesh.quaternion.setFromUnitVectors(_upVec, _tmpVec);
    }
  }

  function applyPoseToStick(stickData, pose) {
    var joints = stickData.joints;
    var bones  = stickData.bones;

    /* Move joints */
    for (var jName in joints) {
      var p = pose[jName];
      if (p) { joints[jName].position.set(p.x, p.y, p.z); }
    }

    /* Move bones */
    for (var i = 0; i < bones.length; i++) {
      var b = bones[i];
      var fp = pose[b.from];
      var tp = pose[b.to];
      if (fp && tp) { positionBone(b.mesh, fp, tp); }
    }
  }

  /* ---------------------------------------------------------- */
  /*  A-Frame Component: avatar-controller                      */
  /* ---------------------------------------------------------- */
  AFRAME.registerComponent("avatar-controller", {

    schema: {
      model:    { type: "string",  default: "" },
      exercise: { type: "string",  default: "squats" },
      speed:    { type: "number",  default: 1 }
    },

    init: function () {
      this._clock = new THREE.Clock();
      this._mixer = null;
      this._currentAction = null;
      this._stickData = null;
      this._modelLoaded = false;
      this._hologramMat = null;

      /* Create hologram material for this avatar */
      if (window.RehabVR && window.RehabVR.createHologramMaterial) {
        this._hologramMat = window.RehabVR.createHologramMaterial({
          color: "#00d4ff",
          opacity: 0.6
        });
      }

      /* Attempt to load GLB model */
      if (this.data.model) {
        this._loadModel(this.data.model);
      } else {
        this._buildFallback();
      }
    },

    /* ---- Model loading ------------------------------------- */
    _loadModel: function (src) {
      var self = this;
      var loader = new THREE.GLTFLoader();

      loader.load(
        src,
        function (gltf) {
          self._onModelLoaded(gltf);
        },
        undefined,
        function (err) {
          console.warn("[avatar-controller] GLB load failed, falling back to stick figure:", err);
          self._buildFallback();
        }
      );
    },

    _onModelLoaded: function (gltf) {
      var scene = gltf.scene;
      this._modelLoaded = true;

      /* Apply hologram material */
      if (this._hologramMat && window.RehabVR) {
        window.RehabVR.applyHologramToMeshes(scene, this._hologramMat);
      }

      /* Add to entity */
      this.el.setObject3D("mesh", scene);

      /* Setup animation mixer */
      if (gltf.animations && gltf.animations.length > 0) {
        this._mixer = new THREE.AnimationMixer(scene);
        this._animations = {};
        for (var i = 0; i < gltf.animations.length; i++) {
          var clip = gltf.animations[i];
          this._animations[clip.name.toLowerCase()] = clip;
        }
        this._playExerciseAnimation(this.data.exercise);
      }

      this.el.emit("avatar-loaded", { model: true });
    },

    _playExerciseAnimation: function (exerciseName) {
      if (!this._mixer) return;
      var key = exerciseName.toLowerCase();
      var clip = this._animations[key];

      /* Try partial match if exact name not found */
      if (!clip) {
        for (var name in this._animations) {
          if (name.indexOf(key) !== -1) { clip = this._animations[name]; break; }
        }
      }
      /* If still nothing, play the first animation */
      if (!clip) {
        var keys = Object.keys(this._animations);
        if (keys.length > 0) { clip = this._animations[keys[0]]; }
      }
      if (!clip) return;

      if (this._currentAction) {
        this._currentAction.fadeOut(0.3);
      }
      var action = this._mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat);
      action.clampWhenFinished = false;
      action.fadeIn(0.3).play();
      this._currentAction = action;
    },

    /* ---- Stick figure fallback ------------------------------ */
    _buildFallback: function () {
      if (!this._hologramMat) {
        /* Create a basic material if hologram shader not loaded yet */
        this._hologramMat = new THREE.MeshBasicMaterial({
          color: 0x00d4ff,
          transparent: true,
          opacity: 0.6,
          wireframe: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
      }

      this._stickData = buildStickFigure(this._hologramMat);
      this.el.setObject3D("mesh", this._stickData.group);
      this.el.emit("avatar-loaded", { model: false, fallback: true });
    },

    /* ---- Update handler ------------------------------------- */
    update: function (oldData) {
      if (!oldData) return;

      /* Exercise changed while model is loaded */
      if (oldData.exercise !== this.data.exercise && this._modelLoaded && this._mixer) {
        this._playExerciseAnimation(this.data.exercise);
      }

      /* Speed changed */
      if (oldData.speed !== this.data.speed && this._currentAction) {
        this._currentAction.setEffectiveTimeScale(this.data.speed);
      }

      /* Model source changed */
      if (oldData.model !== this.data.model && this.data.model) {
        /* Clean up previous */
        this._cleanup();
        this._loadModel(this.data.model);
      }
    },

    /* ---- Per-frame tick -------------------------------------- */
    tick: function (time, delta) {
      var dt = delta / 1000;
      var speed = this.data.speed;

      /* Update hologram material time */
      if (this._hologramMat && this._hologramMat.uniforms) {
        this._hologramMat.uniforms.uTime.value = this._clock.getElapsedTime();
        var cam = this.el.sceneEl.camera;
        if (cam) {
          cam.getWorldPosition(this._hologramMat.uniforms.uCameraPosition.value);
        }
      }

      /* GLB model with animation mixer */
      if (this._mixer) {
        this._mixer.update(dt * speed);
        return;
      }

      /* Stick figure procedural animation */
      if (this._stickData) {
        var exercise = this.data.exercise.toLowerCase();
        var getter = poseGetters[exercise] || poseGetters.squats;

        /* Cycle period in seconds (adjusted by speed) */
        var period;
        if (exercise === "suryanamaskar") {
          period = 24 / speed;         /* 2 seconds per pose, 12 poses */
        } else {
          period = 3 / speed;          /* 3 second cycle for simple exercises */
        }

        var elapsed = this._clock.getElapsedTime();
        var t = (elapsed % period) / period;  /* 0..1 normalized loop position */

        var pose = getter(t);
        applyPoseToStick(this._stickData, pose);
      }
    },

    /* ---- Public API ----------------------------------------- */
    setExercise: function (name) {
      this.el.setAttribute("avatar-controller", "exercise", name);
    },

    setSpeed: function (s) {
      this.el.setAttribute("avatar-controller", "speed", s);
    },

    /* ---- Cleanup -------------------------------------------- */
    _cleanup: function () {
      if (this._mixer) {
        this._mixer.stopAllAction();
        this._mixer = null;
      }
      this._animations = null;
      this._currentAction = null;
      this._stickData = null;
      this._modelLoaded = false;

      var mesh = this.el.getObject3D("mesh");
      if (mesh) {
        this.el.removeObject3D("mesh");
      }
    },

    remove: function () {
      this._cleanup();
      if (this._hologramMat) {
        this._hologramMat.dispose();
        this._hologramMat = null;
      }
    }
  });

  /* ---------------------------------------------------------- */
  /*  HUD Controller component                                  */
  /* ---------------------------------------------------------- */
  AFRAME.registerComponent("hud-controller", {
    schema: {
      exercise:  { type: "string", default: "Squats" },
      repCount:  { type: "number", default: 0 },
      feedback:  { type: "string", default: "Get ready..." }
    },

    init: function () {
      this._exerciseEl = null;
      this._repEl      = null;
      this._feedbackEl = null;

      var self = this;
      /* Find HUD text entities by class or id */
      this.el.sceneEl.addEventListener("loaded", function () {
        self._exerciseEl = document.getElementById("hud-exercise");
        self._repEl      = document.getElementById("hud-reps");
        self._feedbackEl = document.getElementById("hud-feedback");
        self._refresh();
      });
    },

    update: function () { this._refresh(); },

    _refresh: function () {
      if (this._exerciseEl) {
        this._exerciseEl.setAttribute("value", "Exercise: " + this.data.exercise);
      }
      if (this._repEl) {
        this._repEl.setAttribute("value", "Reps: " + this.data.repCount);
      }
      if (this._feedbackEl) {
        this._feedbackEl.setAttribute("value", this.data.feedback);
      }
    },

    /* Public helpers for dynamic updates */
    setExercise: function (name) {
      this.el.setAttribute("hud-controller", "exercise", name);
    },

    incrementReps: function () {
      var current = this.data.repCount;
      this.el.setAttribute("hud-controller", "repCount", current + 1);
    },

    setFeedback: function (msg) {
      this.el.setAttribute("hud-controller", "feedback", msg);
    }
  });

})();
