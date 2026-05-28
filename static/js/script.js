// Current active room
let currentRoom = "General";

// Connect to Flask Socket.IO server
const socket = io();

// Register user with server
socket.emit("register_user", username);

// Get HTML elements
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const messagesContainer = document.getElementById("messages");
const roomTitle = document.getElementById("room-title");
const generalRoom = document.getElementById("general-room");
const gamingRoom = document.getElementById("gaming-room");
const codingRoom = document.getElementById("coding-room");
const onlineUsersContainer = document.getElementById("online-users");
const typingIndicator = document.getElementById("typing-indicator");

// FUNCTION to send message
function sendMessage() {

    const message = messageInput.value;

    // Prevent empty messages
    if (message.trim() === "") return;

    // Send message object to Flask server
    socket.emit("send_message", {

        room: currentRoom,

        username: username,

        text: message,

        time: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        })

    });

    // Clear input
    messageInput.value = "";
}


// Send when button clicked
sendBtn.addEventListener("click", sendMessage);
// General room
generalRoom.addEventListener("click", () => {

    switchRoom("General");
    updateActiveRoomUI(generalRoom);

});

// Gaming room
gamingRoom.addEventListener("click", () => {

    switchRoom("Gaming");
    updateActiveRoomUI(gamingRoom);

});

// Coding room
codingRoom.addEventListener("click", () => {

    switchRoom("Coding");
    updateActiveRoomUI(codingRoom);

});

// Detect typing
messageInput.addEventListener("input", () => {

    socket.emit("typing", {

        username: username,
        room: currentRoom

    });

});

// Render message bubble
function renderMessage(data) {

    const messageWrapper =
        document.createElement("div");

    messageWrapper.classList.add(
        "animate-message"
    );

    if (data.username === username) {

        messageWrapper.className +=
            " flex justify-end";

    } else {

        messageWrapper.className +=
            " flex justify-start";

    }

    const messageBubble =
        document.createElement("div");

    if (data.username === username) {

        messageBubble.className =
            "bg-blue-500 px-4 py-3 rounded-2xl max-w-xs transition hover:scale-[1.02]";

    } else {

        messageBubble.className =
            "bg-zinc-800 px-4 py-3 rounded-2xl max-w-xs transition hover:scale-[1.02]";

    }

    messageBubble.innerHTML = `

        <div class="text-sm font-bold mb-1">
            ${data.username}
        </div>

        <div>
            ${data.text}
        </div>

        <div class="text-xs opacity-70 mt-1 text-right">
            ${data.time}
        </div>

    `;

    messageWrapper.appendChild(messageBubble);

    messagesContainer.appendChild(messageWrapper);

    messagesContainer.scrollTop =
        messagesContainer.scrollHeight;
}

// Load room history
async function loadMessages(roomName) {

    const response =
        await fetch(`/messages/${roomName}`);

    const messages =
        await response.json();

    messagesContainer.innerHTML = "";

    messages.forEach((message) => {

        renderMessage(message);

    });

}

function switchRoom(roomName) {

    // Prevent rejoining same room
    if (roomName === currentRoom) return;

    // Leave old room
    socket.emit("leave_room", currentRoom);

    // Update current room
    currentRoom = roomName;

    // Update room title in UI
    roomTitle.textContent = `# ${currentRoom} Chat`;

    // Join new room
    socket.emit("join_room", currentRoom);

    // Fade out old messages
    messagesContainer.classList.add("opacity-0");

    loadMessages(currentRoom);

    // Fade back in
    setTimeout(() => {
    messagesContainer.classList.remove("opacity-0");
    }, 100);

    console.log("Joined room:", currentRoom);
}

// Update active room UI
function updateActiveRoomUI(activeRoomElement) {

    // Remove active styles from all rooms
    generalRoom.classList.remove("bg-blue-500");
    gamingRoom.classList.remove("bg-blue-500");
    codingRoom.classList.remove("bg-blue-500");

    // Restore default styles
    generalRoom.classList.add("bg-zinc-800");
    gamingRoom.classList.add("bg-zinc-800");
    codingRoom.classList.add("bg-zinc-800");

    // Highlight active room
    activeRoomElement.classList.remove("bg-zinc-800");
    activeRoomElement.classList.add("bg-blue-500");
}


// Send when Enter key pressed
messageInput.addEventListener("keypress", (event) => {

    if (event.key === "Enter") {
        sendMessage();
    }

});

// Receive messages from server
socket.on("receive_message", (data) => {

    renderMessage(data);

});

// Join default room on page load
socket.emit("join_room", currentRoom);

// Default highlighted room
updateActiveRoomUI(generalRoom);
// Update online users UI
socket.on("update_users", (users) => {

    // Clear old list
    onlineUsersContainer.innerHTML = "";

    // Create user elements
    users.forEach((user) => {

        const userElement =
            document.createElement("div");

        userElement.className =
            "bg-zinc-800 px-3 py-2 rounded-xl";

        userElement.innerHTML = `
            🟢 ${user}
        `;

        onlineUsersContainer.appendChild(userElement);

    });

});

// Typing timeout tracker
let typingTimeout;


// Show typing indicator
socket.on("show_typing", (data) => {

    // Show typing text
    typingIndicator.textContent =
        `${data.username} is typing...`;

    // Reset old timeout
    clearTimeout(typingTimeout);

    // Remove typing text after delay
    typingTimeout = setTimeout(() => {

        typingIndicator.textContent = "";

    }, 1000);

});

// Load initial room history
loadMessages(currentRoom);