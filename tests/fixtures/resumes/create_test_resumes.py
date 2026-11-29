from pathlib import Path


OUT = Path(__file__).parent


def pdf_bytes(lines: list[str]) -> bytes:
    # Small, text-only PDF fixture so the resume scorer can extract its content
    # without requiring another Python dependency in the project environment.
    stream_lines = ["BT", "/F1 11 Tf", "54 742 Td"]
    for index, line in enumerate(lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if index:
            stream_lines.append("0 -16 Td")
        stream_lines.append(f"({escaped}) Tj")
    stream_lines.append("ET")
    stream = "\n".join(stream_lines).encode("ascii")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length " + str(len(stream)).encode("ascii") + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    output = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for number, obj in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f"{number} 0 obj\n".encode("ascii"))
        output.extend(obj)
        output.extend(b"\nendobj\n")
    xref_offset = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    output.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode("ascii")
    )
    return bytes(output)


MATCHING = [
    "SYNTHETIC RESUME - ASHA FIELD WORKER TEST",
    "Name: Anitha Rao",
    "Email: anitha.synthetic@example.invalid",
    "Profile: Community health outreach volunteer seeking ASHA field documentation work.",
    "Education: Higher Secondary Certificate; Certificate in Community Health Outreach.",
    "Experience: 2 years supporting village household visits and maternal-child health awareness.",
    "Skills: Telugu, Hindi, English; respectful interviewing; household registers;",
    "vaccination follow-up; nutrition education; referral follow-up; smartphone data entry;",
    "confidentiality and accurate visit documentation.",
    "Note: Synthetic test data only. Not a real person.",
]

UNRELATED = [
    "SYNTHETIC RESUME - UNRELATED ROLE TEST",
    "Name: Rohan Mehta",
    "Email: rohan.synthetic@example.invalid",
    "Profile: Entry-level graphic design applicant.",
    "Education: Diploma in Visual Design.",
    "Experience: 2 years creating logos and product illustrations for a design studio.",
    "Skills: Adobe Illustrator, Photoshop, typography, branding, social media graphics,",
    "video editing and product mockups.",
    "No community health, outreach, household documentation, or Indian-language field-work",
    "experience is listed.",
    "Note: Synthetic test data only. Not a real person.",
]


(OUT / "asha-matching-resume.pdf").write_bytes(pdf_bytes(MATCHING))
(OUT / "unrelated-resume.pdf").write_bytes(pdf_bytes(UNRELATED))
print(f"Created {OUT / 'asha-matching-resume.pdf'}")
print(f"Created {OUT / 'unrelated-resume.pdf'}")
