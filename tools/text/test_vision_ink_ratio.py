"""The optional fast decoder must preserve the exact OCR ink sample."""
import io
import random
import unittest
from unittest.mock import patch

import vision_ocr

try:
    from PIL import Image
except ImportError:
    Image = None


@unittest.skipIf(Image is None, "optional Pillow decoder is not installed")
class InkRatioTest(unittest.TestCase):
    def test_modes_and_boundaries_match_the_builtin_decoder(self):
        rng = random.Random(107)
        for mode in ("L", "RGB", "RGBA"):
            for width, height in ((1, 1), (4, 4), (19, 17), (36, 40)):
                channels = 1 if mode == "L" else len(mode)
                for value in (234, 235, 255, None):
                    with self.subTest(mode=mode, size=(width, height), value=value):
                        size = width * height * channels
                        pixels = bytes([value]) * size if value is not None else rng.randbytes(size)
                        image = Image.frombytes(mode, (width, height), pixels)
                        output = io.BytesIO()
                        image.save(output, format="PNG")
                        png = output.getvalue()
                        with patch.object(vision_ocr, "_pillow_ink_ratio", return_value=None):
                            expected = vision_ocr.png_ink_ratio(png)
                        self.assertIsNotNone(expected)
                        with patch.object(vision_ocr.zlib, "decompress", side_effect=AssertionError("not fast")):
                            self.assertEqual(vision_ocr.png_ink_ratio(png), expected)


if __name__ == "__main__":
    unittest.main()
