
# AskMe Book: AI-Powered PDF Q&A

AskMe Book is a modern web application that allows you to have an interactive conversation with your PDF documents. Simply upload a PDF, and the app's intelligent AI assistant, powered by the Google Gemini API, will answer your questions based on the document's content.

This tool is designed with a focus on privacy, user experience, and accuracy. All PDF processing happens directly in your browser, ensuring your documents remain private.

## ✨ Features

*   **Interactive PDF Q&A:** Upload any PDF and ask questions in natural language.
*   **AI-Powered Answers:** Leverages the powerful `gemini-2.5-flash` model for intelligent, context-aware responses.
*   **Privacy-First:** PDF text extraction is performed entirely on your device. The document file itself is never uploaded to a server.
*   **Persistent Chat History:** The app remembers your conversation for each document using your browser's local storage, allowing you to pick up where you left off.
*   **Markdown Rendering:** AI responses are beautifully formatted with support for lists, bolding, and more, making them easy to read.
*   **Responsive Design:** Enjoy a seamless experience on both desktop and mobile devices.
*   **Light & Dark Modes:** Automatically adapts to your system's theme, with a manual toggle for your preference.
*   **Robust Error Handling:** Provides clear, user-friendly feedback for common issues like password-protected PDFs, corrupted files, or network errors.

## 🛠️ How It Works

The application is built with a modern frontend stack:

*   **Frontend Framework:** **React** with **TypeScript** for a robust and maintainable component-based architecture.
*   **PDF Parsing:** The [**pdf.js**](https://mozilla.github.io/pdf.js/) library is used to read and extract text from PDF files directly in the browser. This avoids the need for server-side processing and keeps user data private.
*   **AI Integration:** The [**@google/genai**](https://www.npmjs.com/package/@google/genai) SDK communicates with the **Google Gemini API**. The extracted PDF text is sent along with the user's question to the model, which generates a relevant answer.
*   **Styling:** The user interface is styled with plain CSS, using CSS variables for easy theming (light/dark modes).
*   **Security:** To prevent Cross-Site Scripting (XSS) attacks from potentially malicious Markdown content in the AI's response, [**DOMPurify**](https://github.com/cure53/DOMPurify) is used to sanitize the HTML before it is rendered.

## 🚀 Getting Started & Setup

This project consists of three main files:
*   `index.html`: The main entry point that loads the necessary scripts and styles.
*   `index.tsx`: The core application logic written in React and TypeScript.
*   `index.css`: Contains all the styles for the application.

To run this project, you need to have a Google Gemini API key.

### **Configuration**

1.  **Obtain an API Key:** Get your API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
2.  **Set Environment Variable:** The application is hardcoded to look for the API key in `process.env.API_KEY`. You must set this environment variable in your deployment environment.

    For local development, a common method is to use a `.env` file.
    1.  Create a file named `.env` in the root directory of the project.
    2.  Add the following line to the file, replacing `YOUR_API_KEY_HERE` with your actual key:

        ```
        API_KEY=YOUR_API_KEY_HERE
        ```
    3.  You will need a development server that supports loading environment variables from a `.env` file (like `vite` or `create-react-app`).

## 📖 How to Use the Application

1.  **Open the App:** Launch the `index.html` file in your web browser.
2.  **Upload a PDF:** You will be greeted with an upload screen. You can either:
    *   Click the "Click to choose a file" box to open a file picker.
    *   Drag and drop a PDF file directly onto the box.
3.  **Processing:** The application will show a "Processing PDF..." indicator. During this time, it's reading the text from your document. This is usually very fast.
4.  **Start Chatting:** Once processing is complete, a chat interface will appear with a welcome message.
5.  **Ask Questions:** Type any question about the document into the text box at the bottom and press **Enter** or click the **Send** button.
6.  **View Answers:** The AI assistant will analyze the document content and provide a detailed answer in the chat window.
7.  **Continue the Conversation:** You can ask follow-up questions to dive deeper into the document's content.
8.  **Upload a New File:** To start over with a new document, click the **"New PDF"** button in the header.
