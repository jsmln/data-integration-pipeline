package server;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

/**
 * MovieServer — Java HTTP Server ================================ Simulates a real web API endpoint
 * that a browser can call via AJAX.
 *
 * This is the "backend" half of the Data Integration Pipeline:
 *
 * Browser (XMLHttpRequest) MovieServer (Java HTTP) │ │ │── GET http://localhost:8080/movies ─▶│ │
 * reads movies.xml │ sets Content-Type: application/xml │◀── 200 OK + XML body ────────────── │ │
 * script.js parses the XML DOM is updated (no page reload)
 *
 * Built using com.sun.net.httpserver — a lightweight HTTP server bundled with the JDK. No external
 * libraries needed.
 *
 * Endpoints: GET /movies → returns movies.xml content GET / → returns index.html (optional, for
 * convenience)
 */
public class movieServer {

  // Port the server listens on
  private static final int PORT = 8080;

  // Path to the web folder — adjust if you place files elsewhere
  // Using relative path: run from the movie-pipeline/ root directory
  private static final String WEB_DIR = "web";

  public static void main(String[] args) throws IOException {

    // ── 1. Create the HTTP server bound to PORT ────────────────────────
    HttpServer server = HttpServer.create(new InetSocketAddress(PORT), 0);

    // ── 2. Register endpoint handlers ─────────────────────────────────
    server.createContext("/movies", new XmlHandler());
    server.createContext("/", new StaticHandler());

    // ── 3. Start the server ────────────────────────────────────────────
    server.setExecutor(null); // use default executor
    server.start();

    System.out.println("╔══════════════════════════════════════════════╗");
    System.out.println("║   Movie Data Pipeline — Server Started       ║");
    System.out.println("╚══════════════════════════════════════════════╝");
    System.out.println("[SERVER] Listening on http://localhost:" + PORT);
    System.out.println("[SERVER] XML endpoint : http://localhost:" + PORT + "/movies");
    System.out.println("[SERVER] Open index.html in your browser and click Fetch.");
    System.out.println("[SERVER] Press Ctrl+C to stop.\n");
  }

  // ══════════════════════════════════════════════════════════════════════
  // /movies — Returns movies.xml
  // This is what XMLHttpRequest calls from the browser
  // ══════════════════════════════════════════════════════════════════════
  static class XmlHandler implements HttpHandler {

    @Override
    public void handle(HttpExchange exchange) throws IOException {

      System.out.printf("[SERVER] %s /movies — from %s%n", exchange.getRequestMethod(),
          exchange.getRemoteAddress());

      // ── CORS Headers ───────────────────────────────────────────────
      // Required so a browser page (even from file://) can call this server.
      // Without CORS, the browser blocks the AJAX response (same-origin policy).
      exchange.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
      exchange.getResponseHeaders().add("Access-Control-Allow-Methods", "GET");
      exchange.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type");

      // Only serve GET requests
      if (!"GET".equalsIgnoreCase(exchange.getRequestMethod())) {
        exchange.sendResponseHeaders(405, -1); // 405 Method Not Allowed
        return;
      }

      // ── Read movies.xml ────────────────────────────────────────────
      File xmlFile = new File(WEB_DIR + "/movies.xml");

      if (!xmlFile.exists()) {
        String error = "movies.xml not found in " + WEB_DIR + "/";
        System.err.println("[SERVER] ERROR: " + error);
        byte[] errBytes = error.getBytes();
        exchange.getResponseHeaders().add("Content-Type", "text/plain");
        exchange.sendResponseHeaders(404, errBytes.length);
        exchange.getResponseBody().write(errBytes);
        exchange.getResponseBody().close();
        return;
      }

      byte[] xmlBytes = Files.readAllBytes(xmlFile.toPath());

      // ── Send response ──────────────────────────────────────────────
      // Content-Type: application/xml tells the browser this is XML data
      exchange.getResponseHeaders().add("Content-Type", "application/xml; charset=UTF-8");
      exchange.sendResponseHeaders(200, xmlBytes.length);

      OutputStream out = exchange.getResponseBody();
      out.write(xmlBytes);
      out.close();

      System.out.println("[SERVER] Served movies.xml (" + xmlBytes.length + " bytes)");
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // / — Serves static files (html, css, js) for convenience
  // You can also just open index.html directly in your browser
  // ══════════════════════════════════════════════════════════════════════
  static class StaticHandler implements HttpHandler {

    @Override
    public void handle(HttpExchange exchange) throws IOException {
      String path = exchange.getRequestURI().getPath();
      if (path.equals("/"))
        path = "/index.html";

      File file = new File(WEB_DIR + path);
      if (!file.exists()) {
        exchange.sendResponseHeaders(404, -1);
        return;
      }

      String contentType = "text/plain";
      if (path.endsWith(".html"))
        contentType = "text/html";
      else if (path.endsWith(".css"))
        contentType = "text/css";
      else if (path.endsWith(".js"))
        contentType = "application/javascript";
      else if (path.endsWith(".xml"))
        contentType = "application/xml";

      byte[] bytes = Files.readAllBytes(file.toPath());
      exchange.getResponseHeaders().add("Content-Type", contentType);
      exchange.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
      exchange.sendResponseHeaders(200, bytes.length);
      exchange.getResponseBody().write(bytes);
      exchange.getResponseBody().close();
    }
  }
}
