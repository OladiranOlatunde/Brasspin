import { servePixelScript } from "@/server/pixel/serve";

// PRD 10.8.2: the pixel script, at the path the install snippet names. Static text, no cookie, no database.
export function GET(request: Request) {
  return servePixelScript(request);
}
