const BOARDS = [
  { id: "g", name: "Technology", description: "Code, hardware, and the web" },
  { id: "x", name: "Photography", description: "Cameras and visual work" },
  { id: "news", name: "News", description: "Current events and world news" },
  { id: "backrooms", name: "The Backrooms", description: "Liminal spaces, lore, and encounters" },
  { id: "mu", name: "Music", description: "Share what you are listening to" },
  { id: "fit", name: "Fitness", description: "Training and healthy habits" },
  { id: "ck", name: "Food & Cooking", description: "Recipes and kitchen experiments" },
  { id: "goon", name: "Gooning", description: "Adults-only discussion · 18+" },
  { id: "sex", name: "Sex & Intimacy", description: "Adult relationships and sexual health · 18+" },
  { id: "furry", name: "Furry", description: "Furry fandom · adults only · 18+" },
  { id: "clap", name: "Clapping", description: "Adults-only discussion · 18+" },
];

const STORAGE_KEY = "nullchan-data-v1";
const THEME_KEY = "nullchan-theme";
const STATIC_MODE = location.protocol === "file:"
  || location.hostname.endsWith(".github.io")
  || new URLSearchParams(location.search).get("static") === "1";

let state = loadState();
let currentBoard = BOARDS[0].id;
let currentThread = null;
let currentView = "index";

function loadState() {
  const fallback = {
    threads: [
      {
        id: crypto.randomUUID(),
        board: "g",
        subject: "What are you building this weekend?",
        body: "Share a project, a sketch, or something you want to learn.",
        name: "Anonymous",
        image: "",
        createdAt: Date.now() - 1000 * 60 * 34,
        replies: [
          { id: crypto.randomUUID(), body: "A tiny personal wiki without JavaScript frameworks.", name: "Anonymous", image: "", createdAt: Date.now() - 1000 * 60 * 20 },
        ],
        reports: 0,
      },
      {
        id: crypto.randomUUID(),
        board: "x",
        subject: "Golden hour from today",
        body: "The shadows were unreal for about five minutes.",
        name: "Anonymous",
        image: "",
        createdAt: Date.now() - 1000 * 60 * 52,
        replies: [],
        reports: 0,
      },
      {
        id: crypto.randomUUID(),
        board: "mu",
        subject: "Albums for a late train ride",
        body: "Window seat, headphones on, no destination required.",
        name: "Anonymous",
        image: "",
        createdAt: Date.now() - 1000 * 60 * 87,
        replies: [],
        reports: 0,
      },
    ],
  };

  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || fallback;
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function plural(count, singular) {
  const pluralized = singular.endsWith("y")
    ? `${singular.slice(0, -1)}ies`
    : `${singular}s`;
  return `${count} ${count === 1 ? singular : pluralized}`;
}

function relativeTime(timestamp) {
  const minutes = Math.max(1, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function anonymousId(post) {
  let hash = 0;
  for (const char of String(post.id)) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
  return `ID:${Math.abs(hash).toString(16).slice(0, 6).toUpperCase()}`;
}

function renderNav() {
  const nav = document.querySelector("#boardNav");
  nav.innerHTML = BOARDS.map(board =>
    `<button data-board="${board.id}" class="${board.id === currentBoard ? "active" : ""}">/${board.id}/</button>`
  ).join("");
  nav.querySelectorAll("[data-board]").forEach(button => {
    button.addEventListener("click", () => openBoard(button.dataset.board));
  });
}

function renderHome() {
  currentBoard = null;
  currentThread = null;
  renderNav();

  const sections = [
    { title: "General", boards: ["g", "x", "news", "backrooms"] },
    { title: "Culture", boards: ["mu", "ck", "fit"] },
    { title: "Adults only · 18+", boards: ["goon", "sex", "furry", "clap"] },
  ];
  const boardActivity = board => {
    const threads = state.threads.filter(thread => thread.board === board.id);
    return {
      threads: threads.length,
      replies: threads.reduce((total, thread) => total + thread.replies.length, 0),
      latest: threads.reduce((latest, thread) => Math.max(latest, thread.createdAt), 0),
    };
  };
  const directory = sections.map(section => `
    <section class="directory-section">
      <h2>${section.title}</h2>
      <div class="directory-boards">
        ${section.boards.map(id => {
          const board = BOARDS.find(item => item.id === id);
          const activity = boardActivity(board);
          const active = activity.latest && Date.now() - activity.latest < 60 * 60 * 1000;
          return `
            <div class="directory-board">
              <button data-board="${board.id}">/${board.id}/</button>
              <div class="directory-board-info">
                <span>${escapeHTML(board.name)}</span>
                <small>${escapeHTML(board.description)}</small>
                <small class="board-counts">${plural(activity.threads, "thread")} · ${plural(activity.replies, "reply")}</small>
              </div>
              ${active ? `<span class="activity-dot" title="Posted in the last hour">● active</span>` : ""}
            </div>`;
        }).join("")}
      </div>
    </section>`).join("");

  const activeBoards = [...BOARDS]
    .map(board => ({ board, ...boardActivity(board) }))
    .sort((a, b) => b.replies - a.replies || b.threads - a.threads || b.latest - a.latest)
    .slice(0, 3);

  const recent = [...state.threads]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 8);

  const app = document.querySelector("#app");
  const aboutCopy = STATIC_MODE
    ? `<p>5chan is a community imageboard organized into topic-based boards. Browse threads and start conversations; in this free static version, new posts are saved only in this browser.</p>
       <p>Accounts, private messages, and sharing posts between visitors require a server and are not available in this static version.</p>`
    : `<p>5chan is a community imageboard organized into topic-based boards. Start a thread, share an image, or join a conversation by replying — you can post on the boards without creating an account.</p>
       <p>Want to talk one-to-one? Register or sign in to use private messages. Threads and replies are shared with everyone visiting this 5chan.</p>`;
  app.innerHTML = `
    <section class="home-index">
      <header class="home-masthead">
        <div class="home-logotype">
          <svg class="home-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
            <path class="mark-outline" d="M20 3.5c-9.1 0-16.5 5.8-16.5 13 0 4.2 2.5 7.8 6.5 10.1L7.5 33l8.2-4.1c1.4.4 2.8.6 4.3.6 9.1 0 16.5-5.8 16.5-13S29.1 3.5 20 3.5Z" />
            <text class="mark-five" x="15" y="23.8">5</text>
            <path class="mark-branch" d="M25 11.5v17m0-11h7" />
            <circle class="mark-node" cx="25" cy="11.5" r="1.7" />
            <circle class="mark-node" cx="25" cy="17.5" r="1.7" />
            <circle class="mark-node" cx="25" cy="28.5" r="1.7" />
            <circle class="mark-node" cx="32" cy="17.5" r="1.7" />
          </svg>
          chan
        </div>
        <p>AN ANONYMOUS IMAGEBOARD</p>
        <div class="home-rule"></div>
        <p class="home-intro">Pick a board. Start a thread. Speak freely.</p>
      </header>
      <section class="about-5chan">
        <h1>What is 5chan?</h1>
        ${aboutCopy}
      </section>
      <div class="home-columns">
        <div class="home-directory">
          <div class="home-section-title">Board directory <span>[${BOARDS.length} boards]</span></div>
          ${directory}
        </div>
        <aside class="home-recent">
          <div class="home-section-title">Most active boards</div>
          <div class="active-boards">
            ${activeBoards.map(({ board, threads, replies }, index) => `
              <button class="active-board-row" data-board="${board.id}">
                <span class="active-rank">${index + 1}.</span>
                <strong>/${board.id}/</strong>
                <span>${escapeHTML(board.name)}</span>
                <small>${plural(threads, "thread")} · ${plural(replies, "reply")}</small>
              </button>`).join("")}
          </div>
          <div class="home-section-title">Recent threads</div>
          ${recent.length ? recent.map(thread => {
            const board = BOARDS.find(item => item.id === thread.board);
            return `
              <button class="recent-thread" data-thread="${thread.id}">
                <span class="recent-board">/${board?.id || "?"}/</span>
                <strong>${escapeHTML(thread.subject || thread.body.slice(0, 52))}</strong>
                <small>${plural(thread.replies.length, "reply")} · ${relativeTime(thread.createdAt)}</small>
              </button>`;
          }).join("") : `<p class="home-empty">No threads yet. Pick a board and make the first one.</p>`}
          <p class="home-footnote">${STATIC_MODE
            ? "Static edition: posts are stored only in this browser."
            : "All posts are stored on this board's host."}</p>
        </aside>
      </div>
    </section>`;

  app.querySelectorAll("[data-board]").forEach(button => {
    button.addEventListener("click", () => openBoard(button.dataset.board));
  });
  app.querySelectorAll("[data-thread]").forEach(button => {
    button.addEventListener("click", () => {
      const thread = state.threads.find(item => item.id === button.dataset.thread);
      if (thread) {
        currentBoard = thread.board;
        renderNav();
        openThread(thread.id);
      }
    });
  });
}

function confirmAdultBoard(boardId) {
  if (!["goon", "sex", "furry", "clap"].includes(boardId) || sessionStorage.getItem("5chan-adult-board") === "confirmed") {
    return true;
  }
  if (!confirm("Adults-only board. You must be 18 or older to enter. Continue?")) return false;
  sessionStorage.setItem("5chan-adult-board", "confirmed");
  return true;
}

function openBoard(boardId) {
  if (!confirmAdultBoard(boardId)) return;
  currentBoard = boardId;
  currentThread = null;
  renderNav();
  renderBoard();
}

function renderBoard() {
  const board = BOARDS.find(item => item.id === currentBoard);
  const template = document.querySelector("#boardTemplate");
  const app = document.querySelector("#app");
  app.replaceChildren(template.content.cloneNode(true));
  app.querySelector(".eyebrow").textContent = `/${board.id}/ ${board.description}`;
  app.querySelector("h1").textContent = board.name;
  if (board.id === "goon") app.querySelector("#adultBoardNotice").hidden = false;

  const composer = app.querySelector("#composer");
  app.querySelector("#newThreadButton").addEventListener("click", () => {
    composer.hidden = !composer.hidden;
  });

  app.querySelector("input[name=image]").addEventListener("change", event => {
    app.querySelector("#threadFileName").textContent = event.target.files[0]?.name || "No image selected";
  });

  app.querySelector("#threadForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("image");
    let image = "";
    if (file instanceof File && file.size) {
      if (file.size > 2 * 1024 * 1024) {
        alert("Please choose an image smaller than 2 MB.");
        return;
      }
      image = await readFile(file);
    }

    const thread = {
      id: crypto.randomUUID(),
      board: currentBoard,
      subject: String(data.get("subject")).trim(),
      body: String(data.get("body")).trim(),
      name: String(data.get("name")).trim() || "Anonymous",
      image,
      createdAt: Date.now(),
      replies: [],
      reports: 0,
    };
    await api("/api/threads", {
      method: "POST",
      body: JSON.stringify({
        board: thread.board,
        subject: thread.subject,
        body: thread.body,
        name: thread.name,
        image: thread.image,
      }),
    });
    state.threads = await api("/api/threads");
    saveState();
    form.reset();
    app.querySelector("#threadFileName").textContent = "No image selected";
    composer.hidden = true;
    renderBoard();
  });

  app.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
      currentView = button.dataset.view;
      app.querySelectorAll("[data-view]").forEach(item => item.classList.toggle("active", item === button));
      renderBoardContent(app);
    });
  });

  app.querySelector("#searchInput").addEventListener("input", event => {
    renderBoardContent(app, event.target.value);
  });
  renderBoardContent(app);
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function boardThreads(query = "") {
  const needle = query.trim().toLowerCase();
  return state.threads
    .filter(thread => thread.board === currentBoard)
    .filter(thread => {
      if (!needle) return true;
      return `${thread.subject} ${thread.body} ${thread.name}`.toLowerCase().includes(needle);
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

function renderBoardContent(app, query = "") {
  const content = app.querySelector("#boardContent");
  const threads = boardThreads(query);
  if (!threads.length) {
    content.innerHTML = `<div class="empty">No threads found.</div>`;
    return;
  }

  if (currentView === "index") {
    content.innerHTML = `<div class="index-list">${threads.map(threadCardIndex).join("")}</div>`;
  } else {
    content.innerHTML = `<div class="catalog">${threads.map(threadCardCatalog).join("")}</div>`;
  }

  content.querySelectorAll("[data-thread]").forEach(card => {
    card.addEventListener("click", () => openThread(card.dataset.thread));
  });
}

function threadCardCatalog(thread) {
  const image = thread.image
    ? `<img class="catalog-image" src="${thread.image}" alt="">`
    : `<div class="catalog-placeholder">#</div>`;
  return `
    <article class="catalog-card">
      <button data-thread="${thread.id}">
        ${image}
        <div class="catalog-copy">
          <h2>${escapeHTML(thread.subject || "Untitled")}</h2>
          <p>${escapeHTML(thread.body)}</p>
          <div class="catalog-meta">
            <span>${plural(thread.replies.length, "reply")}</span>
            <span>${relativeTime(thread.createdAt)}</span>
          </div>
        </div>
      </button>
    </article>`;
}

function threadCardIndex(thread) {
  const image = thread.image
    ? `<img src="${thread.image}" alt="">`
    : `<div class="mini-placeholder">#</div>`;
  return `
    <article class="index-card">
      <button data-thread="${thread.id}">
        ${image}
        <div>
          <h2>${escapeHTML(thread.subject || "Untitled")}</h2>
          <p>${escapeHTML(thread.body)}</p>
        </div>
        <div class="stats">
          <div>${plural(thread.replies.length, "reply")}</div>
          <div>${relativeTime(thread.createdAt)}</div>
        </div>
      </button>
    </article>`;
}

function openThread(threadId) {
  currentThread = threadId;
  const thread = state.threads.find(item => item.id === threadId);
  if (!thread) return;
  if (!confirmAdultBoard(thread.board)) return;

  const template = document.querySelector("#threadTemplate");
  const app = document.querySelector("#app");
  app.replaceChildren(template.content.cloneNode(true));
  app.querySelector("#backButton").addEventListener("click", () => renderBoard());
  app.querySelector("#reportThreadButton").addEventListener("click", () => {
    api(`/api/threads/${thread.id}/report`, { method: "POST", body: "{}" })
      .then(async result => {
        state.threads = await api("/api/threads");
        saveState();
        if (result.removed) renderBoard();
        else alert("Thread reported.");
      })
      .catch(error => alert(error.message));
  });

  renderThread(app, thread);

  app.querySelector("#replyForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("image");
    let image = "";
    if (file instanceof File && file.size) {
      if (file.size > 2 * 1024 * 1024) {
        alert("Please choose an image smaller than 2 MB.");
        return;
      }
      image = await readFile(file);
    }
    await api(`/api/threads/${thread.id}/replies`, {
      method: "POST",
      body: JSON.stringify({
        body: String(data.get("body")).trim(),
        name: String(data.get("name")).trim() || "Anonymous",
        image,
      }),
    });
    state.threads = await api("/api/threads");
    saveState();
    form.reset();
    renderThread(app, state.threads.find(item => item.id === thread.id));
  });
}

function renderThread(app, thread) {
  const content = app.querySelector("#threadContent");
  content.innerHTML = [
    renderPost(thread, true),
    ...thread.replies.map(reply => renderPost(reply, false)),
  ].join("");
  content.querySelectorAll("[data-report-reply]").forEach(button => {
    button.addEventListener("click", () => {
      const reply = thread.replies.find(item => item.id === button.dataset.reportReply);
      if (reply) {
        api(`/api/threads/${thread.id}/replies/${reply.id}`, { method: "DELETE" })
          .then(async () => {
            state.threads = await api("/api/threads");
            saveState();
            renderThread(app, state.threads.find(item => item.id === thread.id));
          })
          .catch(error => alert(error.message));
      }
    });
  });
}

function renderPost(post, isOp) {
  const subject = isOp && post.subject ? `<strong>${escapeHTML(post.subject)}</strong> · ` : "";
  const image = post.image ? `<img class="post-image" src="${post.image}" alt="">` : "";
  const reportButton = isOp
    ? ""
    : `<button data-report-reply="${post.id}" title="Remove reply">⚑ Remove</button>`;
  const body = escapeHTML(post.body).replace(/^(&gt;.*)$/gm, '<span class="greentext">$1</span>');
  return `
    <article class="post ${isOp ? "op" : "reply-post"}">
      ${image}
      <div>
        <div class="post-header">
          ${subject}<strong>${escapeHTML(post.name)}</strong>
          · ${anonymousId(post)} · ${new Date(post.createdAt).toLocaleString()}
          · No.${post.id.slice(0, 8)}
        </div>
        <div class="post-body">${body}</div>
        <div class="post-actions">${reportButton}</div>
      </div>
    </article>`;
}

document.querySelector("#brandButton").addEventListener("click", renderHome);

document.querySelector("#themeButton").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next === "dark" ? "dark" : "";
  localStorage.setItem(THEME_KEY, next);
});

const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme === "dark") document.documentElement.dataset.theme = "dark";
renderNav();
renderHome();

const messagesDialog = document.querySelector("#messagesDialog");
const accountDialog = document.querySelector("#accountDialog");
const accountPanel = document.querySelector("#accountPanel");
const accountButton = document.querySelector("#accountButton");
const authPanel = document.querySelector("#authPanel");
const peopleList = document.querySelector("#peopleList");
const messageList = document.querySelector("#messageList");
const messageForm = document.querySelector("#messageForm");
const conversationHeader = document.querySelector("#conversationHeader");
let currentUser = null;
let selectedPerson = null;
let messageTimer = null;
let oauthProviders = { google: false, apple: false, github: false };
let oauthAvailabilityError = "";

if (STATIC_MODE) {
  accountButton.hidden = true;
  document.querySelector("#messagesButton").hidden = true;
}

accountButton.addEventListener("click", async () => {
  accountDialog.showModal();
  await refreshAccount();
});

document.querySelector("#closeAccount").addEventListener("click", () => {
  accountDialog.close();
});

document.querySelector("#messagesButton").addEventListener("click", async () => {
  messagesDialog.showModal();
  await refreshAccount();
  if (currentUser) await refreshPeople();
});

document.querySelector("#closeMessages").addEventListener("click", () => {
  messagesDialog.close();
});

async function api(path, options = {}) {
  if (STATIC_MODE) return staticApi(path, options);
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Request failed");
  return data;
}

function staticApi(path, options) {
  const method = options.method || "GET";
  const payload = options.body ? JSON.parse(options.body) : {};

  if (path === "/api/threads" && method === "GET") return Promise.resolve(state.threads);
  if (path === "/api/threads" && method === "POST") {
    const thread = {
      id: crypto.randomUUID(),
      board: payload.board,
      subject: payload.subject || "",
      body: payload.body,
      name: payload.name || "Anonymous",
      image: payload.image || "",
      createdAt: Date.now(),
      replies: [],
      reports: 0,
    };
    state.threads.unshift(thread);
    saveState();
    return Promise.resolve({ id: thread.id });
  }

  const replyMatch = path.match(/^\/api\/threads\/([^/]+)\/replies$/);
  if (replyMatch && method === "POST") {
    const thread = state.threads.find(item => item.id === replyMatch[1]);
    if (!thread) return Promise.reject(new Error("Thread not found"));
    thread.replies.push({
      id: crypto.randomUUID(),
      body: payload.body,
      name: payload.name || "Anonymous",
      image: payload.image || "",
      createdAt: Date.now(),
    });
    saveState();
    return Promise.resolve({ id: thread.replies[thread.replies.length - 1].id });
  }

  const reportMatch = path.match(/^\/api\/threads\/([^/]+)\/report$/);
  if (reportMatch && method === "POST") {
    const thread = state.threads.find(item => item.id === reportMatch[1]);
    if (!thread) return Promise.reject(new Error("Thread not found"));
    thread.reports += 1;
    const removed = thread.reports >= 3;
    if (removed) state.threads = state.threads.filter(item => item !== thread);
    saveState();
    return Promise.resolve({ removed });
  }

  const deleteReplyMatch = path.match(/^\/api\/threads\/([^/]+)\/replies\/([^/]+)$/);
  if (deleteReplyMatch && method === "DELETE") {
    const thread = state.threads.find(item => item.id === deleteReplyMatch[1]);
    if (thread) {
      thread.replies = thread.replies.filter(reply => reply.id !== deleteReplyMatch[2]);
      saveState();
    }
    return Promise.resolve({ ok: true });
  }

  return Promise.reject(new Error("This feature requires the server-backed version of 5chan."));
}

async function refreshAccount() {
  try {
    oauthProviders = await api("/api/auth/providers");
    oauthAvailabilityError = "";
  } catch (error) {
    oauthAvailabilityError = error.message;
  }

  try {
    currentUser = await api("/api/me");
    renderLoggedIn();
  } catch {
    currentUser = null;
    renderAuth();
  }
}

function renderAuth() {
  selectedPerson = null;
  peopleList.innerHTML = "";
  messageForm.hidden = true;
  conversationHeader.textContent = "Sign in to chat";
  messageList.innerHTML = `<div class="message-empty">Create an account to message other users.</div>`;
  authPanel.innerHTML = `
    <form class="auth-form" id="authForm">
      <input name="username" minlength="3" maxlength="24" required placeholder="Username" autocomplete="username">
      <input name="password" minlength="6" maxlength="128" required type="password" placeholder="Password" autocomplete="current-password">
      <div class="auth-actions">
        <button class="primary-button" type="submit" name="action" value="login">Sign in</button>
        <button class="text-button" type="submit" name="action" value="register">Register</button>
      </div>
    </form>`;
  accountButton.textContent = "Sign in / Register";
  accountButton.title = "Sign in or create an account";
  renderAccountPanel();
  authPanel.querySelector("#authForm").addEventListener("submit", async event => {
    event.preventDefault();
    const submitter = event.submitter;
    const data = new FormData(event.currentTarget);
    try {
      currentUser = await api(`/api/${submitter.value}`, {
        method: "POST",
        body: JSON.stringify({
          username: String(data.get("username")).trim(),
          password: String(data.get("password")),
        }),
      });
      renderLoggedIn();
      await refreshPeople();
    } catch (error) {
      alert(error.message);
    }
  });
}

function renderAccountPanel() {
  if (currentUser) {
    accountPanel.innerHTML = `
      <div class="account-signed-in">
        <strong>@${escapeHTML(currentUser.username)}</strong>
        <span class="account-status">You are signed in. Your account is ready for private messages.</span>
        <button class="primary-button" id="accountSignOut" type="button">Sign out</button>
      </div>`;
    accountButton.textContent = `@${currentUser.username}`;
    accountButton.title = "Manage your account";
    accountPanel.querySelector("#accountSignOut").addEventListener("click", signOut);
    return;
  }

  accountPanel.innerHTML = `
    <form class="account-form" id="accountForm">
      <label>
        Username
        <input name="username" minlength="3" maxlength="24" required autocomplete="username" placeholder="Choose a username">
      </label>
      <label>
        Password
        <input name="password" minlength="6" maxlength="128" required type="password" autocomplete="current-password" placeholder="At least 6 characters">
      </label>
      <div class="auth-actions">
        <button class="primary-button" type="submit" name="action" value="login">Sign in</button>
        <button class="text-button" type="submit" name="action" value="register">Create account</button>
      </div>
    </form>
    <div class="oauth-options">
      <div class="oauth-divider"><span>or continue with</span></div>
      <div class="oauth-buttons">
        ${["google", "apple", "github"].map(provider => `
          <button type="button" class="oauth-button" data-oauth-provider="${provider}"
            ${oauthProviders[provider] ? "" : "disabled"}
            title="${oauthProviders[provider] ? `Continue with ${provider}` : `${provider} sign-in needs OAuth app configuration`}">
            ${provider[0].toUpperCase()}${provider.slice(1)}
          </button>`).join("")}
      </div>
      <small>${oauthAvailabilityError
        ? `Could not check provider setup: ${escapeHTML(oauthAvailabilityError)}`
        : Object.values(oauthProviders).some(Boolean)
          ? "Use a provider button to securely sign in."
          : "Google, Apple, and GitHub sign-in need provider app credentials and a public HTTPS callback URL."}</small>
    </div>`;
  accountButton.textContent = "Sign in / Register";
  accountButton.title = "Sign in or create an account";
  accountPanel.querySelectorAll("[data-oauth-provider]").forEach(button => {
    button.addEventListener("click", () => {
      if (oauthProviders[button.dataset.oauthProvider]) {
        window.location.assign(`/api/auth/${button.dataset.oauthProvider}`);
      }
    });
  });
  accountPanel.querySelector("#accountForm").addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      currentUser = await api(`/api/${event.submitter.value}`, {
        method: "POST",
        body: JSON.stringify({
          username: String(data.get("username")).trim(),
          password: String(data.get("password")),
        }),
      });
      renderLoggedIn();
      await refreshPeople();
    } catch (error) {
      alert(error.message);
    }
  });
}

function renderLoggedIn() {
  authPanel.innerHTML = `
    <div class="logged-in">
      <strong>@${escapeHTML(currentUser.username)}</strong>
      <button class="text-button" id="logoutButton">Sign out</button>
    </div>`;
  authPanel.querySelector("#logoutButton").addEventListener("click", async () => {
    await signOut();
  });
  renderAccountPanel();
}

async function signOut() {
  try {
    await api("/api/logout", { method: "POST", body: "{}" });
    if (messageTimer) clearInterval(messageTimer);
    selectedPerson = null;
    await refreshAccount();
  } catch (error) {
    alert(error.message);
  }
}

async function refreshPeople() {
  const people = await api("/api/users");
  peopleList.innerHTML = people.length
    ? people.map(person => `
        <button class="person-button ${selectedPerson?.id === person.id ? "active" : ""}" data-person-id="${person.id}">
          @${escapeHTML(person.username)}
        </button>`).join("")
    : `<div class="message-empty">No other users yet.</div>`;

  peopleList.querySelectorAll("[data-person-id]").forEach(button => {
    button.addEventListener("click", () => selectPerson(
      people.find(person => person.id === Number(button.dataset.personId))
    ));
  });
}

async function selectPerson(person) {
  selectedPerson = person;
  conversationHeader.textContent = `@${person.username}`;
  messageForm.hidden = false;
  await refreshPeople();
  await refreshMessages();
  if (messageTimer) clearInterval(messageTimer);
  messageTimer = setInterval(refreshMessages, 3000);
}

async function refreshMessages() {
  if (!selectedPerson || !currentUser) return;
  const messages = await api(`/api/messages?with_id=${selectedPerson.id}`);
  messageList.innerHTML = messages.length
    ? messages.map(message => `
        <div class="message-bubble ${message.sender_id === currentUser.id ? "mine" : ""}">
          ${escapeHTML(message.body)}
        </div>`).join("")
    : `<div class="message-empty">Start the conversation.</div>`;
  messageList.scrollTop = messageList.scrollHeight;
}

messageForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!selectedPerson) return;
  const data = new FormData(event.currentTarget);
  try {
    await api("/api/messages", {
      method: "POST",
      body: JSON.stringify({
        recipient_id: selectedPerson.id,
        body: String(data.get("body")).trim(),
      }),
    });
    event.currentTarget.reset();
    await refreshMessages();
  } catch (error) {
    alert(error.message);
  }
});

api("/api/threads")
  .then(async threads => {
    if (!threads.length && state.threads.length) {
      for (const thread of state.threads) {
        const created = await api("/api/threads", {
          method: "POST",
          body: JSON.stringify({
            board: thread.board,
            subject: thread.subject,
            body: thread.body,
            name: thread.name,
            image: thread.image,
          }),
        });
        for (const reply of thread.replies) {
          await api(`/api/threads/${created.id}/replies`, {
            method: "POST",
            body: JSON.stringify({
              body: reply.body,
              name: reply.name,
              image: reply.image,
            }),
          });
        }
      }
      threads = await api("/api/threads");
    }
    state.threads = threads;
    saveState();
    renderHome();
  })
  .catch(error => {
    alert(`Could not load shared threads: ${error.message}`);
  });
