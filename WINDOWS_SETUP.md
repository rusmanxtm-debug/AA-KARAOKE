# Windows Setup Guide for aa-karaoke-system

This guide will help you set up and run the **aa-karaoke-system** on a Windows machine.

## Prerequisites

Before interacting with the code, you need to install a few tools on your Windows computer:

1.  **Node.js (LTS Version)**
    *   Download the "LTS" (Long Term Support) version from [nodejs.org](https://nodejs.org/).
    *   Run the installer and follow the prompts.
    *   *Tip*: Make sure to check the box that says "Automatically install the necessary tools..." if available, or just standard installation is usually fine.

2.  **Git for Windows**
    *   Download from [git-scm.com](https://git-scm.com/download/win).
    *   Install it with default settings. Use "Git Bash" if you prefer a Linux-like terminal, or just use Command Prompt / PowerShell.

3.  **Visual Studio Code** (Recommended)
    *   Download from [code.visualstudio.com](https://code.visualstudio.com/).
    *   It's the best editor for this project.

## 1. Get the Project

If you are copying the files from your Linux machine:
1.  Copy the entire `aa-karaoke-system` folder to your Windows machine (e.g., to `C:\Users\YourName\Documents\aa-karaoke-system`).
2.  **Important**: delete the `node_modules` folder and the `.next` folder if you copied them. These contain Linux-specific binaries that won't work on Windows. You will reinstall them in the next step.

## 2. Install Dependencies

1.  Open **Command Prompt**, **PowerShell**, or **VS Code Terminal**.
2.  Navigate to your project folder:
    ```powershell
    cd path\to\aa-karaoke-system
    ```
3.  Install the project libraries:
    ```powershell
    npm install
    ```

## 3. Database Setup

This project uses SQLite, which works great on Windows.

1.  **Environment Variables**:
    *   Ensure you have a `.env` file in the root folder.
    *   If you copied it from Linux, it should be fine. It typically contains `DATABASE_URL="file:./dev.db"`.

2.  **Initialize Database**:
    Run this command to set up the database structure:
    ```powershell
    npx prisma db push
    ```

3.  **Seed Data** (Optional but recommended):
    To add the initial list of songs and dummy data:
    ```powershell
    node scripts/seed-songs.js
    ```

## 4. Run the Application

1.  Start the development server:
    ```powershell
    npm run dev
    ```
2.  Open your browser (Edge, Chrome, etc.) and go to:
    *   [http://localhost:3000](http://localhost:3000)

## Troubleshooting

*   **'npm' is not recognized**: Restart your terminal or computer after installing Node.js.
*   **Database errors**: Delete the `prisma/dev.db` file and run `npx prisma db push` again to reset the database.
*   **Binding errors**: If `npm install` fails on `bcryptjs` or other native modules, make sure you deleted the `node_modules` folder from the Linux copy before trying to install on Windows.
