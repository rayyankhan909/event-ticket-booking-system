from io import BytesIO

import qrcode
from qrcode.image.svg import SvgPathImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.models.booking import Booking


def build_qr_payload(booking: Booking) -> str:
    """Return non-PII booking verification identifier encoded into the ticket QR code."""
    return booking.booking_reference


def generate_booking_qr_svg(booking: Booking) -> bytes:
    """Render an ISO-standard SVG QR code containing the booking reference."""
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(build_qr_payload(booking))
    qr.make(fit=True)
    img = qr.make_image(image_factory=SvgPathImage)
    buffer = BytesIO()
    img.save(buffer)
    return buffer.getvalue()


def generate_booking_qr_png(booking: Booking) -> bytes:
    """Render a high-contrast PNG QR code containing the booking reference."""
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=2,
    )
    qr.add_data(build_qr_payload(booking))
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    return buffer.getvalue()


def generate_ticket_pdf(booking: Booking) -> bytes:
    """Generate a formatted, downloadable OnShow E-Ticket PDF with booking details and QR code."""
    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    # Header bar
    pdf.setFillColor(colors.HexColor("#5B21B6"))
    pdf.rect(0, height - 90, width, 90, fill=True, stroke=False)
    pdf.setFillColor(colors.white)
    pdf.setFont("Helvetica-Bold", 22)
    pdf.drawString(42, height - 48, "ONSHOW — Official Event E-Ticket")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(42, height - 68, "Discover. Book. Experience. • Valid for venue entry scan")

    # Outer ticket box
    box_x = 40
    box_y = height - 430
    box_w = width - 80
    box_h = 300
    pdf.setFillColor(colors.HexColor("#FFFFFF"))
    pdf.setStrokeColor(colors.HexColor("#CBD5E1"))
    pdf.roundRect(box_x, box_y, box_w, box_h, 12, fill=True, stroke=True)

    # Left section: Event & Booking Info
    event_name = booking.event.name if booking.event else "OnShow Event"
    venue = booking.event.venue if booking.event else ""
    category = (booking.event.category if booking.event else "").title()
    event_dt = (
        booking.event.event_datetime.strftime("%d %b %Y, %I:%M %p %Z")
        if booking.event and booking.event.event_datetime
        else ""
    )
    booked_dt = booking.booked_at.strftime("%d %b %Y, %I:%M %p %Z") if booking.booked_at else ""
    attendee_name = booking.user.full_name if booking.user else "Guest"

    pdf.setFillColor(colors.HexColor("#6D28D9"))
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(box_x + 22, box_y + box_h - 32, f"STATUS: {booking.status} • {category}")

    pdf.setFillColor(colors.HexColor("#0F172A"))
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(box_x + 22, box_y + box_h - 58, event_name[:44])

    pdf.setFillColor(colors.HexColor("#475569"))
    pdf.setFont("Helvetica", 11)
    pdf.drawString(box_x + 22, box_y + box_h - 80, f"Venue: {venue[:55]}")
    pdf.drawString(box_x + 22, box_y + box_h - 98, f"Event Date & Time: {event_dt}")

    pdf.setStrokeColor(colors.HexColor("#E2E8F0"))
    pdf.line(box_x + 22, box_y + box_h - 116, box_x + box_w - 195, box_y + box_h - 116)

    assigned_seats_text = (
        ", ".join(
            f"{bs.section_name} (Row {bs.row_label}, Seat {bs.seat_number})"
            for bs in (booking.seats or [])
        )
        if getattr(booking, "seats", None)
        else "General Admission"
    )

    details = [
        ("Booking Reference", booking.booking_reference),
        ("Attendee", attendee_name[:32]),
        ("Tickets Booked", f"{booking.ticket_count} Ticket(s)"),
        ("Assigned Seats", assigned_seats_text[:48]),
        ("Price Per Ticket", f"INR {booking.price_per_ticket}"),
        ("Total Amount Paid", f"INR {booking.total_amount}"),
        ("Booked On", booked_dt),
    ]
    y_cursor = box_y + box_h - 140
    for label, value in details:
        pdf.setFillColor(colors.HexColor("#64748B"))
        pdf.setFont("Helvetica", 9.5)
        pdf.drawString(box_x + 22, y_cursor, label)
        pdf.setFillColor(colors.HexColor("#0F172A"))
        pdf.setFont("Helvetica-Bold", 10.5)
        pdf.drawString(box_x + 150, y_cursor, str(value))
        y_cursor -= 21

    # Vertical dashed divider + QR Code stub on right
    qr_x = box_x + box_w - 175
    pdf.setDash(4, 3)
    pdf.setStrokeColor(colors.HexColor("#CBD5E1"))
    pdf.line(qr_x - 10, box_y + 18, qr_x - 10, box_y + box_h - 18)
    pdf.setDash()

    qr_bytes = generate_booking_qr_png(booking)
    qr_image = ImageReader(BytesIO(qr_bytes))
    pdf.drawImage(qr_image, qr_x + 12, box_y + 100, width=135, height=135)

    pdf.setFillColor(colors.HexColor("#475569"))
    pdf.setFont("Helvetica", 9)
    pdf.drawCentredString(qr_x + 80, box_y + 80, "Booking Reference")
    pdf.setFillColor(colors.HexColor("#0F172A"))
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawCentredString(qr_x + 80, box_y + 64, booking.booking_reference)
    pdf.setFillColor(colors.HexColor("#64748B"))
    pdf.setFont("Helvetica", 8.5)
    pdf.drawCentredString(qr_x + 80, box_y + 46, "Scan at entry gate")

    # Entry instructions below ticket
    pdf.setFillColor(colors.HexColor("#334155"))
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(42, box_y - 34, "Important Entry & Cancellation Information")
    pdf.setFillColor(colors.HexColor("#475569"))
    pdf.setFont("Helvetica", 9.5)
    pdf.drawString(
        42,
        box_y - 54,
        "1. Present this E-Ticket PDF or QR pass at the venue entry gate.",
    )
    pdf.drawString(
        42,
        box_y - 70,
        "2. Ticket validity is tied directly to booking reference "
        + booking.booking_reference
        + " in OnShow.",
    )
    pdf.drawString(
        42,
        box_y - 86,
        "3. Eligible bookings may only be cancelled before the event start time.",
    )

    pdf.showPage()
    pdf.save()
    return buffer.getvalue()
