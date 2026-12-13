"""
Shipment barcodes.

A Code 128 barcode encoding the tracking reference exactly as printed
(e.g. "AEV-4FQP-3MJJ-8YMC"), so any standard handheld scanner returns a value
the tracking page accepts. SVG for the dashboard and printed labels; PNG for
email, because most mail clients do not display SVG.
"""

from io import BytesIO

from barcode import Code128
from barcode.writer import ImageWriter, SVGWriter


def tracking_barcode_svg(reference: str) -> bytes:
    """SVG bytes for the reference. Human-readable text is left to the label layout."""
    buffer = BytesIO()
    Code128(reference, writer=SVGWriter()).write(
        buffer,
        options={
            "module_width": 0.3,  # mm per bar unit
            "module_height": 18.0,  # mm bar height
            "quiet_zone": 4.0,  # mm blank margin each side (scanner requirement)
            "write_text": False,
            "background": "#FFFFFF",
            "foreground": "#0B0B0C",
        },
    )
    return buffer.getvalue()


def tracking_barcode_png(reference: str) -> bytes:
    """PNG bytes for email: rendered at 2x so it stays sharp on high-density screens."""
    buffer = BytesIO()
    Code128(reference, writer=ImageWriter(format="PNG")).write(
        buffer,
        options={
            "module_width": 0.4,
            "module_height": 16.0,
            "quiet_zone": 4.0,
            "write_text": False,
            "dpi": 300,
            "background": "#FFFFFF",
            "foreground": "#0B0B0C",
        },
    )
    return buffer.getvalue()
