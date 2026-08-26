/* =========================================================
   CARGUIDE AI
   PROFESSIONAL CHAT JAVASCRIPT
========================================================= */

console.log("CarGuide AI JavaScript loaded");


/* =========================================================
   GLOBAL STATE
========================================================= */

let selectedFiles = [];

let isSending = false;

let lastUserMessage = "";


/* =========================================================
   DOM
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    const input =
        document.getElementById("messageInput");

    const sendBtn =
        document.getElementById("sendBtn");

    const attachBtn =
        document.getElementById("attachBtn");

    const fileInput =
        document.getElementById("fileInput");


    if (!input) {
        console.error(
            "messageInput not found"
        );

        return;
    }


    if (!sendBtn) {
        console.error(
            "sendBtn not found"
        );

        return;
    }


    /* =========================================
       ENTER
    ========================================== */

    input.addEventListener(
        "keydown",
        handleMessageKey
    );


    /* =========================================
       SEND BUTTON
    ========================================== */

    sendBtn.addEventListener(
        "click",
        () => {

            console.log(
                "Send button clicked"
            );

            sendMessage();

        }
    );


    /* =========================================
       AUTO RESIZE
    ========================================== */

    input.addEventListener(
        "input",
        autoResizeTextarea
    );


    /* =========================================
       ATTACH
    ========================================== */

    if (attachBtn && fileInput) {

        attachBtn.addEventListener(
            "click",
            () => {

                fileInput.click();

            }
        );


        fileInput.addEventListener(
            "change",
            handleFiles
        );

    }


    console.log(
        "CarGuide AI ready"
    );

});


/* =========================================================
   ENTER KEY HANDLER
========================================================= */

function handleMessageKey(event) {

    if (event.key !== "Enter") {
        return;
    }


    /*

       ENTER
       = SEND

       SHIFT + ENTER
       = NEW LINE

    */

    if (!event.shiftKey) {

        event.preventDefault();

        console.log(
            "Enter detected -> sending"
        );

        sendMessage();

    }

}


/* =========================================================
   AUTO RESIZE
========================================================= */

function autoResizeTextarea() {

    const input =
        document.getElementById(
            "messageInput"
        );

    if (!input) {
        return;
    }


    input.style.height =
        "auto";


    const newHeight =
        Math.min(
            input.scrollHeight,
            180
        );


    input.style.height =
        newHeight + "px";

}


/* =========================================================
   FILE HANDLING
========================================================= */

function handleFiles(event) {

    const files =
        Array.from(
            event.target.files || []
        );


    if (!files.length) {
        return;
    }


    files.forEach(file => {

        const alreadyExists =
            selectedFiles.some(
                existing =>
                    existing.name === file.name &&
                    existing.size === file.size
            );


        if (!alreadyExists) {

            selectedFiles.push(file);

        }

    });


    renderAttachmentPreview();


    /*
       Allow selecting the same file
       again later.
    */

    event.target.value = "";

}


/* =========================================================
   ATTACHMENT PREVIEW
========================================================= */

function renderAttachmentPreview() {

    const preview =
        document.getElementById(
            "attachmentPreview"
        );


    if (!preview) {
        return;
    }


    preview.innerHTML = "";


    selectedFiles.forEach(
        (file, index) => {

            const item =
                document.createElement(
                    "div"
                );


            item.className =
                "attachment-item";


            const icon =
                getFileIcon(file);


            item.innerHTML = `

                <span>
                    ${icon}
                </span>

                <span>
                    ${escapeHtml(file.name)}
                </span>

                <button
                    type="button"
                    class="attachment-remove"
                    title="Remove file"
                >
                    ×
                </button>

            `;


            item
                .querySelector(
                    ".attachment-remove"
                )
                .addEventListener(
                    "click",
                    () => {

                        selectedFiles.splice(
                            index,
                            1
                        );

                        renderAttachmentPreview();

                    }
                );


            preview.appendChild(item);

        }
    );

}


/* =========================================================
   FILE ICON
========================================================= */

function getFileIcon(file) {

    const type =
        file.type || "";


    if (
        type.startsWith(
            "image/"
        )
    ) {
        return "🖼️";
    }


    if (
        type.startsWith(
            "video/"
        )
    ) {
        return "🎥";
    }


    if (
        type.startsWith(
            "audio/"
        )
    ) {
        return "🎵";
    }


    if (
        type.includes("pdf")
    ) {
        return "📕";
    }


    if (
        type.includes("word") ||
        file.name.endsWith(".doc") ||
        file.name.endsWith(".docx")
    ) {
        return "📘";
    }


    if (
        type.includes("sheet") ||
        file.name.endsWith(".xls") ||
        file.name.endsWith(".xlsx") ||
        file.name.endsWith(".csv")
    ) {
        return "📊";
    }


    return "📎";

}


/* =========================================================
   SEND MESSAGE
========================================================= */

async function sendMessage() {

    if (isSending) {

        console.log(
            "Already sending..."
        );

        return;

    }


    const input =
        document.getElementById(
            "messageInput"
        );


    const chat =
        document.getElementById(
            "chat"
        );


    const sendBtn =
        document.getElementById(
            "sendBtn"
        );


    if (!input || !chat) {

        console.error(
            "Chat elements missing"
        );

        return;

    }


    const message =
        input.value.trim();


    /*
       Allow attachment-only messages,
       but normally require text.
    */

    if (
        !message &&
        selectedFiles.length === 0
    ) {

        input.focus();

        return;

    }


    isSending = true;


    if (sendBtn) {

        sendBtn.disabled =
            true;

    }


    lastUserMessage =
        message;


    /* =========================================
       REMOVE WELCOME
    ========================================== */

    const welcome =
        document.getElementById(
            "welcome"
        );


    if (welcome) {

        welcome.remove();

    }


    /* =========================================
       USER MESSAGE
    ========================================== */

    const userRow =
        createUserMessage(
            message,
            selectedFiles
        );


    chat.appendChild(
        userRow
    );


    scrollChat();


    /* =========================================
       SAVE FILES
    ========================================== */

    const filesToSend =
        [...selectedFiles];


    /* =========================================
       CLEAR INPUT
    ========================================== */

    input.value = "";

    input.style.height =
        "auto";


    selectedFiles =
        [];


    renderAttachmentPreview();


    /* =========================================
       TYPING
    ========================================== */

    const typingRow =
        createTypingMessage();


    chat.appendChild(
        typingRow
    );


    scrollChat();


    /* =========================================
       REQUEST
    ========================================== */

    try {

        const formData =
            new FormData();


        formData.append(
            "message",
            message
        );


        filesToSend.forEach(
            file => {

                formData.append(
                    "files",
                    file
                );

            }
        );


        console.log(
            "Sending /api/chat..."
        );


        const response =
            await fetch(
                "/api/chat",
                {
                    method: "POST",
                    body: formData
                }
            );


        console.log(
            "HTTP status:",
            response.status
        );


        /*
           IMPORTANT:
           Read JSON only once.
        */

        let data;


        try {

            data =
                await response.json();

        }
        catch (jsonError) {

            throw new Error(
                "The server returned an invalid response."
            );

        }


        console.log(
            "API response:",
            data
        );


        /*
           IMPORTANT:
           If response is not OK,
           stop here.

           DO NOT create an AI answer.
        */

        if (!response.ok) {

            const serverError =
                data.error ||
                data.message ||
                `Server error (${response.status})`;


            throw new Error(
                serverError
            );

        }


        /*
           Successful response must contain answer.
        */

        const answer =
            data.answer;


        if (
            !answer ||
            !String(answer).trim()
        ) {

            throw new Error(
                "The AI returned an empty answer."
            );

        }


        /* =====================================
           REMOVE TYPING
        ====================================== */

        typingRow.remove();


        /* =====================================
           AI MESSAGE
        ====================================== */

        const aiRow =
            createAIMessage(
                String(answer),
                message
            );


        chat.appendChild(
            aiRow
        );


        scrollChat();

    }
    catch (error) {

        console.error(
            "CHAT ERROR:",
            error
        );


        /*
           Remove typing ONLY.
           Do not remove user message.
        */

        if (
            typingRow &&
            typingRow.parentNode
        ) {

            typingRow.remove();

        }


        /* =====================================
           ONE ERROR MESSAGE ONLY
        ====================================== */

        const errorRow =
            createErrorMessage(
                getFriendlyError(
                    error
                ),
                message
            );


        chat.appendChild(
            errorRow
        );


        scrollChat();

    }
    finally {

        isSending =
            false;


        if (sendBtn) {

            sendBtn.disabled =
                false;

        }


        input.focus();

    }

}


/* =========================================================
   USER MESSAGE
========================================================= */

function createUserMessage(
    message,
    files
) {

    const row =
        document.createElement(
            "div"
        );


    row.className =
        "message-row user";


    const box =
        document.createElement(
            "div"
        );


    box.className =
        "message user-message";


    const name =
        document.createElement(
            "div"
        );


    name.className =
        "message-name";


    name.textContent =
        "You";


    const text =
        document.createElement(
            "div"
        );


    text.className =
        "message-text";


    text.textContent =
        message ||
        "Attached files";


    box.appendChild(
        name
    );


    box.appendChild(
        text
    );


    /* =========================================
       ATTACHMENTS
    ========================================== */

    if (files && files.length) {

        const filesBox =
            document.createElement(
                "div"
            );


        filesBox.className =
            "message-tools";


        files.forEach(
            file => {

                const fileSpan =
                    document.createElement(
                        "span"
                    );


                fileSpan.className =
                    "tool-button";


                fileSpan.textContent =
                    `${getFileIcon(file)} ${file.name}`;


                filesBox.appendChild(
                    fileSpan
                );

            }
        );


        box.appendChild(
            filesBox
        );

    }


    /* =========================================
       USER TOOLS
       ONLY EDIT + COPY
    ========================================== */

    const tools =
        document.createElement(
            "div"
        );


    tools.className =
        "message-tools";


    const editButton =
        createToolButton(
            "✏️ Edit",
            () => {

                startEditUserMessage(
                    box,
                    message
                );

            }
        );


    const copyButton =
        createToolButton(
            "📋 Copy",
            () => {

                copyText(
                    message,
                    copyButton
                );

            }
        );


    tools.appendChild(
        editButton
    );


    tools.appendChild(
        copyButton
    );


    box.appendChild(
        tools
    );


    row.appendChild(
        box
    );


    return row;

}


/* =========================================================
   AI MESSAGE
========================================================= */

function createAIMessage(
    answer,
    originalQuestion
) {

    const row =
        document.createElement(
            "div"
        );


    row.className =
        "message-row ai";


    const box =
        document.createElement(
            "div"
        );


    box.className =
        "message ai-message";


    const name =
        document.createElement(
            "div"
        );


    name.className =
        "message-name";


    name.textContent =
        "CarGuide AI";


    const text =
        document.createElement(
            "div"
        );


    text.className =
        "message-text";


    text.textContent =
        answer;


    box.appendChild(
        name
    );


    box.appendChild(
        text
    );


    /* =========================================
       AI TOOLS
    ========================================== */

    const tools =
        document.createElement(
            "div"
        );


    tools.className =
        "message-tools";


    const copyButton =
        createToolButton(
            "📋 Copy",
            () => {

                copyText(
                    answer,
                    copyButton
                );

            }
        );


    const upButton =
        createToolButton(
            "👍",
            () => {

                rateAnswer(
                    box,
                    "up",
                    upButton,
                    downButton
                );

            }
        );


    const downButton =
        createToolButton(
            "👎",
            () => {

                rateAnswer(
                    box,
                    "down",
                    upButton,
                    downButton
                );

            }
        );


    const regenerateButton =
        createToolButton(
            "🔄 Regenerate",
            () => {

                regenerateAnswer(
                    row,
                    originalQuestion
                );

            }
        );


    tools.appendChild(
        copyButton
    );


    tools.appendChild(
        upButton
    );


    tools.appendChild(
        downButton
    );


    tools.appendChild(
        regenerateButton
    );


    box.appendChild(
        tools
    );


    row.appendChild(
        box
    );


    return row;

}


/* =========================================================
   ERROR MESSAGE
========================================================= */

function createErrorMessage(
    error,
    originalQuestion
) {

    const row =
        document.createElement(
            "div"
        );


    row.className =
        "message-row ai";


    const box =
        document.createElement(
            "div"
        );


    box.className =
        "message ai-message";


    const name =
        document.createElement(
            "div"
        );


    name.className =
        "message-name";


    name.textContent =
        "CarGuide AI";


    const text =
        document.createElement(
            "div"
        );


    text.className =
        "message-text error-message";


    text.textContent =
        error;


    box.appendChild(
        name
    );


    box.appendChild(
        text
    );


    const tools =
        document.createElement(
            "div"
        );


    tools.className =
        "message-tools";


    const retry =
        createToolButton(
            "🔄 Retry",
            () => {

                row.remove();

                const input =
                    document.getElementById(
                        "messageInput"
                    );

                if (input) {

                    input.value =
                        originalQuestion;

                    autoResizeTextarea();

                    sendMessage();

                }

            }
        );


    tools.appendChild(
        retry
    );


    box.appendChild(
        tools
    );


    row.appendChild(
        box
    );


    return row;

}


/* =========================================================
   TYPING MESSAGE
========================================================= */

function createTypingMessage() {

    const row =
        document.createElement(
            "div"
        );


    row.className =
        "message-row ai";


    const box =
        document.createElement(
            "div"
        );


    box.className =
        "message ai-message";


    box.innerHTML = `

        <div class="message-name">
            CarGuide AI
        </div>

        <div class="typing">

            <span></span>
            <span></span>
            <span></span>

        </div>

    `;


    row.appendChild(
        box
    );


    return row;

}


/* =========================================================
   TOOL BUTTON
========================================================= */

function createToolButton(
    label,
    action
) {

    const button =
        document.createElement(
            "button"
        );


    button.type =
        "button";


    button.className =
        "tool-button";


    button.textContent =
        label;


    button.addEventListener(
        "click",
        action
    );


    return button;

}


/* =========================================================
   COPY
========================================================= */

async function copyText(
    text,
    button
) {

    try {

        await navigator.clipboard.writeText(
            text
        );


        const oldText =
            button.textContent;


        button.textContent =
            "✓ Copied";


        setTimeout(
            () => {

                button.textContent =
                    oldText;

            },
            1500
        );

    }
    catch (error) {

        console.error(
            "Copy failed:",
            error
        );

    }

}


/* =========================================================
   EDIT USER QUESTION
========================================================= */

function startEditUserMessage(
    box,
    oldText
) {

    const messageText =
        box.querySelector(
            ".message-text"
        );


    const tools =
        box.querySelector(
            ".message-tools"
        );


    if (!messageText) {
        return;
    }


    messageText.style.display =
        "none";


    if (tools) {

        tools.style.display =
            "none";

    }


    const editArea =
        document.createElement(
            "textarea"
        );


    editArea.className =
        "edit-textarea";


    editArea.value =
        oldText;


    const actions =
        document.createElement(
            "div"
        );


    actions.className =
        "edit-actions";


    const save =
        document.createElement(
            "button"
        );


    save.type =
        "button";


    save.className =
        "edit-save";


    save.textContent =
        "Save & Send";


    const cancel =
        document.createElement(
            "button"
        );


    cancel.type =
        "button";


    cancel.className =
        "edit-cancel";


    cancel.textContent =
        "Cancel";


    actions.appendChild(
        save
    );


    actions.appendChild(
        cancel
    );


    box.appendChild(
        editArea
    );


    box.appendChild(
        actions
    );


    editArea.focus();


    save.addEventListener(
        "click",
        () => {

            const newText =
                editArea.value.trim();


            if (!newText) {
                return;
            }


            const row =
                box.closest(
                    ".message-row"
                );


            if (row) {

                row.remove();

            }


            const input =
                document.getElementById(
                    "messageInput"
                );


            input.value =
                newText;


            autoResizeTextarea();


            sendMessage();

        }
    );


    cancel.addEventListener(
        "click",
        () => {

            editArea.remove();

            actions.remove();

            messageText.style.display =
                "";


            if (tools) {

                tools.style.display =
                    "";

            }

        }
    );

}


/* =========================================================
   RATING
========================================================= */

function rateAnswer(
    box,
    rating,
    upButton,
    downButton
) {

    upButton.classList.remove(
        "active"
    );


    downButton.classList.remove(
        "active"
    );


    if (rating === "up") {

        upButton.classList.add(
            "active"
        );

    }


    if (rating === "down") {

        downButton.classList.add(
            "active"
        );

    }


    console.log(
        "Answer rating:",
        rating
    );


    /*
       Optional backend endpoint.

       If your backend later contains
       /api/rating, this will save it.
    */

    fetch(
        "/api/rating",
        {
            method: "POST",

            headers: {
                "Content-Type":
                    "application/json"
            },

            body: JSON.stringify({
                rating: rating
            })
        }
    )
    .catch(
        () => {
            /*
               Rating saving is optional.
               UI still works if endpoint
               is not available.
            */
        }
    );

}


/* =========================================================
   REGENERATE
========================================================= */

async function regenerateAnswer(
    row,
    question
) {

    if (isSending) {
        return;
    }


    row.remove();


    const input =
        document.getElementById(
            "messageInput"
        );


    if (!input) {
        return;
    }


    input.value =
        question;


    autoResizeTextarea();


    await sendMessage();

}


/* =========================================================
   FRIENDLY ERROR
========================================================= */

function getFriendlyError(
    error
) {

    const text =
        String(
            error?.message ||
            error ||
            ""
        );


    if (
        text.includes("503") ||
        text.includes("UNAVAILABLE") ||
        text.includes("temporarily busy")
    ) {

        return (
            "The AI service is temporarily busy. " +
            "Please try again in a few seconds."
        );

    }


    if (
        text.includes("401") ||
        text.includes("403") ||
        text.includes("API key")
    ) {

        return (
            "The Gemini API key is missing or invalid. " +
            "Check your .env file."
        );

    }


    if (
        text.includes("429")
    ) {

        return (
            "The AI request limit was reached. " +
            "Please wait a moment and try again."
        );

    }


    if (
        text.includes("Failed to fetch")
    ) {

        return (
            "Cannot connect to the CarGuide AI server. " +
            "Make sure Flask is running."
        );

    }


    return text ||
        "Sorry, I couldn't process your request.";

}


/* =========================================================
   SCROLL
========================================================= */

function scrollChat() {

    const chat =
        document.getElementById(
            "chat"
        );


    if (!chat) {
        return;
    }


    setTimeout(
        () => {

            chat.scrollTop =
                chat.scrollHeight;

        },
        20
    );

}


/* =========================================================
   HTML ESCAPE
========================================================= */

function escapeHtml(
    value
) {

    return String(value)
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}
