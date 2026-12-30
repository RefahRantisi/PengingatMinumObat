from flask import Flask, jsonify, request, send_from_directory
from PIL import Image
import io
import os

app = Flask(__name__, static_folder=".")

@app.get("/")
def index():
    return send_from_directory(".", "index.html")

@app.get("/<path:path>")
def static_files(path):
    return send_from_directory(".", path)

@app.post("/api/ocr")
def ocr():
    file = request.files.get("image")
    if not file:
        return jsonify({"error": "Foto tidak ditemukan"}), 400
    try:
        image = Image.open(io.BytesIO(file.read())).convert("RGB")
        try:
            from paddleocr import PaddleOCR
            engine = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
            result = engine.ocr(image, cls=True)
            lines = []
            for page in result or []:
                for item in page:
                    if item and len(item) > 1:
                        lines.append(str(item[1][0]))
            return jsonify({"text": "\n".join(lines), "engine": "paddleocr"})
        except Exception as exc:
            return jsonify({"error": "PaddleOCR belum tersedia", "detail": str(exc)}), 503
    except Exception as exc:
        return jsonify({"error": "Foto tidak bisa dibaca", "detail": str(exc)}), 400

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
