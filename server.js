const WebSocket = require("ws");
const http = require("http");

const server = http.createServer();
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
    /*
      data = {
        id: "esp32-room1",
        temp: 29.3,
        humidity: 62
      }
    */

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
  // send current state immediately
  ws.send(JSON.stringify([...sensors.values()]));
});

server.listen(8080, () => {
  console.log("WebSocket server running on port 8080");
});

