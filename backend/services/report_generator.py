import io
import tempfile
import os
from datetime import datetime
from typing import Dict, Any, Optional

from fpdf import FPDF
from services.supabase_client import supabase_admin


class RehabReport(FPDF):
    """Custom PDF class for rehabilitation session reports."""

    def header(self):
        self.set_font("Helvetica", "B", 16)
        self.set_text_color(0, 100, 180)
        self.cell(0, 10, "RehabVR - Session Report", ln=True, align="C")
        self.set_draw_color(0, 100, 180)
        self.line(10, 25, 200, 25)
        self.ln(10)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(128, 128, 128)
        self.cell(0, 10, f"RehabVR Report - Page {self.page_no()}/{{nb}}", align="C")


def _draw_accuracy_bar(pdf: FPDF, x: float, y: float, width: float, height: float, value: float):
    """
    Draw a horizontal accuracy bar chart on the PDF.
    value is between 0 and 100.
    """
    # Background bar (light gray)
    pdf.set_fill_color(220, 220, 220)
    pdf.rect(x, y, width, height, "F")

    # Filled portion -- color varies by accuracy
    fill_width = (value / 100.0) * width
    if value >= 80:
        pdf.set_fill_color(46, 204, 113)  # green
    elif value >= 60:
        pdf.set_fill_color(241, 196, 15)  # yellow
    elif value >= 40:
        pdf.set_fill_color(230, 126, 34)  # orange
    else:
        pdf.set_fill_color(231, 76, 60)   # red

    pdf.rect(x, y, fill_width, height, "F")

    # Border
    pdf.set_draw_color(100, 100, 100)
    pdf.rect(x, y, width, height, "D")

    # Percentage label
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(0, 0, 0)
    pdf.set_xy(x + width + 3, y)
    pdf.cell(20, height, f"{value:.1f}%", align="L")


def _add_section_title(pdf: FPDF, title: str):
    """Add a styled section title."""
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(0, 70, 140)
    pdf.cell(0, 8, title, ln=True)
    pdf.set_draw_color(0, 70, 140)
    pdf.line(pdf.get_x(), pdf.get_y(), pdf.get_x() + 60, pdf.get_y())
    pdf.ln(3)


def _add_field(pdf: FPDF, label: str, value: str):
    """Add a label-value pair."""
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(60, 60, 60)
    pdf.cell(55, 7, f"{label}:", align="L")
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(0, 0, 0)
    pdf.cell(0, 7, value, ln=True)


def generate_report(
    patient_name: str,
    session_data: Dict[str, Any],
    doctor_id: str,
    session_id: str,
) -> Optional[str]:
    """
    Generate a PDF report for a rehabilitation session and upload it
    to Supabase Storage.

    Args:
        patient_name: Name of the patient
        session_data: Dict containing all session fields
        doctor_id: UUID of the doctor (for storage path)
        session_id: UUID of the session (for filename)

    Returns:
        Signed download URL for the uploaded PDF, or None on failure.
    """
    pdf = RehabReport()
    pdf.alias_nb_pages()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=20)

    # -- Patient Information --
    _add_section_title(pdf, "Patient Information")
    _add_field(pdf, "Patient Name", patient_name)
    session_date_raw = session_data.get("session_date", "")
    if session_date_raw:
        try:
            dt = datetime.fromisoformat(str(session_date_raw).replace("Z", "+00:00"))
            formatted_date = dt.strftime("%B %d, %Y at %I:%M %p")
        except (ValueError, TypeError):
            formatted_date = str(session_date_raw)
    else:
        formatted_date = datetime.utcnow().strftime("%B %d, %Y at %I:%M %p")
    _add_field(pdf, "Session Date", formatted_date)
    pdf.ln(5)

    # -- Exercise Details --
    _add_section_title(pdf, "Exercise Details")
    exercise_type = session_data.get("exercise_type", "N/A")
    _add_field(pdf, "Exercise Type", exercise_type.replace("_", " ").title())

    duration = session_data.get("duration_seconds", 0)
    minutes = duration // 60
    seconds = duration % 60
    _add_field(pdf, "Duration", f"{minutes}m {seconds}s")

    _add_field(pdf, "Repetitions", str(session_data.get("repetition_count", 0)))
    pdf.ln(5)

    # -- Performance Metrics --
    _add_section_title(pdf, "Performance Metrics")

    # Accuracy bar chart
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(60, 60, 60)
    pdf.cell(55, 10, "Accuracy Score:", align="L")
    accuracy = float(session_data.get("accuracy_score", 0))
    _draw_accuracy_bar(pdf, 65, pdf.get_y() + 2, 100, 6, accuracy)
    pdf.ln(12)

    # Fatigue bar chart
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(60, 60, 60)
    pdf.cell(55, 10, "Fatigue Score:", align="L")
    fatigue = float(session_data.get("fatigue_score", 0))
    _draw_accuracy_bar(pdf, 65, pdf.get_y() + 2, 100, 6, fatigue)
    pdf.ln(12)

    _add_field(pdf, "Respiratory Rate", f"{session_data.get('respiratory_rate', 0):.1f} breaths/min")
    _add_field(pdf, "Improvement Index", f"{session_data.get('improvement_index', 0):.2f}")
    pdf.ln(5)

    # -- Feedback Summary --
    _add_section_title(pdf, "Feedback Summary")
    feedback_log = session_data.get("feedback_log")
    if feedback_log and isinstance(feedback_log, list):
        pdf.set_font("Helvetica", "", 10)
        pdf.set_text_color(0, 0, 0)
        # Deduplicate and list unique feedback messages
        seen = set()
        for msg in feedback_log:
            msg_str = str(msg)
            if msg_str not in seen:
                seen.add(msg_str)
                pdf.cell(5, 6, chr(8226))  # bullet point
                pdf.cell(0, 6, f"  {msg_str}", ln=True)
    else:
        pdf.set_font("Helvetica", "I", 10)
        pdf.set_text_color(128, 128, 128)
        pdf.cell(0, 6, "No feedback recorded for this session.", ln=True)

    pdf.ln(10)

    # -- Summary Box --
    pdf.set_fill_color(240, 248, 255)
    pdf.set_draw_color(0, 100, 180)
    box_y = pdf.get_y()
    pdf.rect(10, box_y, 190, 25, "DF")
    pdf.set_xy(15, box_y + 3)
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(0, 70, 140)
    pdf.cell(0, 7, "Session Summary", ln=True)
    pdf.set_x(15)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(0, 0, 0)
    summary = (
        f"The patient completed {session_data.get('repetition_count', 0)} repetitions of "
        f"{exercise_type.replace('_', ' ')} with an accuracy of {accuracy:.1f}% "
        f"over {minutes}m {seconds}s."
    )
    pdf.multi_cell(180, 6, summary)

    # -- Write PDF to bytes --
    pdf_bytes = pdf.output()

    # -- Upload to Supabase Storage --
    storage_path = f"{doctor_id}/{session_id}.pdf"
    try:
        supabase_admin.storage.from_("reports").upload(
            path=storage_path,
            file=pdf_bytes,
            file_options={"content-type": "application/pdf", "upsert": "true"},
        )
    except Exception as e:
        error_msg = str(e)
        # If the file already exists, try to update it
        if "Duplicate" in error_msg or "already exists" in error_msg:
            supabase_admin.storage.from_("reports").update(
                path=storage_path,
                file=pdf_bytes,
                file_options={"content-type": "application/pdf"},
            )

    # -- Generate signed URL (valid for 1 hour) --
    try:
        signed = supabase_admin.storage.from_("reports").create_signed_url(
            path=storage_path,
            expires_in=3600,
        )
        if isinstance(signed, dict):
            return signed.get("signedURL") or signed.get("signedUrl")
        return signed.signed_url if hasattr(signed, "signed_url") else str(signed)
    except Exception:
        # Fallback: return public URL path
        return f"/storage/v1/object/sign/reports/{storage_path}"
