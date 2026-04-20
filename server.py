import http.server
import socketserver
import json
import urllib.request
import urllib.parse
import os

PORT = 9001
DIRECTORY = "."

class MyHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/api/translate':
            print("Translation request received...")
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            data = json.loads(post_data)

            # Extract data
            summary = data.get('summary', '')
            key_points = data.get('keyPoints', [])
            target_lang = data.get('target', 'en')
            source_lang = data.get('source', 'auto')

            LIBRE_TRANSLATE_URL = "https://translate.argosopentech.com/translate"
            
            def translate_text(text):
                if not text: return ""
                
                # Try Google Translate free endpoint first (much more stable than LibreTranslate)
                try:
                    url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={target_lang}&dt=t&q={urllib.parse.quote(text)}"
                    req = urllib.request.Request(url)
                    with urllib.request.urlopen(req, timeout=5) as response:
                        res_data = json.loads(response.read().decode('utf-8'))
                        # Google returns [[["translated", "source", ...], ...]]
                        translated = "".join([part[0] for part in res_data[0]])
                        return translated
                except Exception as e:
                    print(f"Google Translate failed: {e}")

                # Fallback to local (no translation)
                return text

            try:
                # Use threads for parallel translation of key points for speed
                translated_summary = translate_text(summary)
                translated_key_points = [translate_text(kp) for kp in key_points]
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({
                    "summary": translated_summary,
                    "keyPoints": translated_key_points
                }).encode('utf-8'))
            except Exception as e:
                print(f"Translation error: {e}")
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode('utf-8'))
        else:
            self.send_error(404, "File not found")

if __name__ == "__main__":
    with socketserver.TCPServer(("", PORT), MyHandler) as httpd:
        print(f"Serving at port {PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
