# AA Karaoke System - Server Operations

## Quick Start / Stop

We have provided helper scripts in the `scripts/` directory to easily start and stop the server.

### Starting the Server
To start the development server (Next.js + Socket.io):

```bash
./scripts/start_server.sh
```

This will:
1.  Check if ports 3000 or 3001 are blocked and clear them if necessary.
2.  Run `npm run dev`.
3.  Show logs in the terminal.

### Stopping the Server
To stop the server:
1.  If you are running it in the terminal, simply press **Ctrl+C**.
2.  If it is running in the background or stuck, run:

```bash
./scripts/stop_server.sh
```

This will forcefully kill any processes listening on ports 3000 (Next.js) and 3001 (Socket Server).

---

## Manual Commands

You can also use standard `npm` commands:

- **Start Dev Server**: `npm run dev`
- **Build for Production**: `npm run build`
- **Start Production Server**: `npm start`

---

## 📺 Connecting a Samsung Smart TV (Testing)

To display the karaoke screen on your Samsung Smart TV:

1.  **Ensure Same Network**: Make sure your TV and this computer are connected to the same Wi-Fi or LAN network.
2.  **Open TV Browser**: Open the web browser on your Samsung TV.
3.  **Enter URL**: Type the following address:
    
    ```
    http://192.168.1.6:3000/room/1
    ```
    *(Replace `1` with the specific Room ID you are testing).*

4.  **Connect Mobile Remote**:
    - On your phone, go to: `http://192.168.1.6:3000/mobile`
    - Enter the same Room ID (e.g., `1`) to control the TV.

> **Note**: `192.168.1.6` is your current local IP. If your router restarts, this might change. Run `hostname -I` in the terminal to check the new IP.
