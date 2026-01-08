const WebSocket = require("ws");
const http = require("http");
const fs = require("fs");
const path = require("path");

// HTTP server (serves index.html)
const server = http.createServer((req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    const filePath = path.join(__dirname, "index.html");

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end("Server error");
        return;
      }

      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
});

// WebSocket servers
const wssEsp = new WebSocket.Server({ noServer: true });
const wssClient = new WebSocket.Server({ noServer: true });

// store latest data per ESP
const sensors = new Map();

// upgrade routing
server.on("upgrade", (req, socket, head) => {
  if (req.url === "/esp") {
    wssEsp.handleUpgrade(req, socket, head, ws => {
      wssEsp.emit("connection", ws);
    });
  } else if (req.url === "/client") {
    wssClient.handleUpgrade(req, socket, head, ws => {
      wssClient.emit("connection", ws);
    });
  } else {
    socket.destroy();
  }
});

// ESP32 connection
wssEsp.on("connection", ws => {
  ws.on("message", msg => {
    const data = JSON.parse(msg.toString());

    sensors.set(data.id, data);

    // broadcast to all frontend clients
    const payload = JSON.stringify([...sensors.values()]);
    wssClient.clients.forEach(c => {
      if (c.readyState === WebSocket.OPEN) {
        c.send(payload);
      }
    });
  });
});

// Frontend connection
wssClient.on("connection", ws => {
  ws.send(JSON.stringify([...sensors.values()]));
});

server.listen(8080, () => {
  console.log("Server running at http://localhost:8080");
});
