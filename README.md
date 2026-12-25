# Smart Form Website with AI

## Setup
1. Extract the zip file and open a terminal in the project folder.
2. Run `npm install` to install `express` and `@google/genai`.
3. Copy `.env.example` to `.env` and fill in your `GEMINI_API_KEY`, `GOOGLE_SHEET_WEBAPP_URL`, and `ADMIN_PASSWORD`.
4. Create a Google Sheet with a tab named `Responses` and headers: `Date`, `Name`, `Email`, `Choice`, `Message`, `AI Summary`.
5. Paste `apps-script/Code.gs` into **Extensions > Apps Script**, deploy as a Web App (Execute as: Me, Who has access: Anyone), and paste the Web App URL into `.env`.
6. Start the app with `npm start` and open `http://localhost:3000` (form, served from `index.html`) and `http://localhost:3000/admin` (admin panel).
