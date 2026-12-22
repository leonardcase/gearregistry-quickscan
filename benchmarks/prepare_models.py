"""Extract the two local inference archives bundled with the demo; no downloads."""
from pathlib import Path
import tarfile
root = Path(__file__).resolve().parent
for name in ("det", "rec"):
    with tarfile.open(root.parent / "dist" / "paddle" / f"official_{name}.tar") as archive:
        for member in archive.getmembers():
            if not member.isfile():
                continue
            expected = {f"PP-OCRv6_tiny_{name}_onnx_infer/inference.onnx", f"PP-OCRv6_tiny_{name}_onnx_infer/inference.yml"}
            if member.name not in expected:
                raise ValueError(f"Unexpected model entry: {member.name}")
            dest = root / "models" / member.name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(archive.extractfile(member).read())
