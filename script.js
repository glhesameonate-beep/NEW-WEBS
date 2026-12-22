
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const DB_NAME = "EllayChristmasGift";
const STORE = "media";

let db;
let pendingMemories = [];
let tracks = [];
let currentTrack = -1;
let audioUrl = null;

function toast(message) {
    alert(message);
}

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = () => {
            const database = request.result;

            if (!database.objectStoreNames.contains(STORE)) {
                database.createObjectStore(STORE, {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function store(mode = "readonly") {
    return db.transaction(STORE, mode).objectStore(STORE);
}

function saveRecord(record) {
    return new Promise((resolve, reject) => {
        const request = store("readwrite").add(record);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function getRecords() {
    return new Promise((resolve, reject) => {
        const request = store().getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function deleteRecord(id) {
    return new Promise(resolve => {
        const request = store("readwrite").delete(id);
        request.onsuccess = () => resolve();
    });
}

function clearRecords() {
    return new Promise(resolve => {
        const request = store("readwrite").clear();
        request.onsuccess = () => resolve();
    });
}

// PASSWORD
$("#enter").onclick = () => {
    if ($("#gatePass").value === "ILOVEYOU") {
        $("#gate").classList.add("hidden");
        $("#site").classList.remove("hidden");
    } else {
        $("#gateError").textContent = "Incorrect password. Try again ♡";
    }
};

$("#gatePass").addEventListener("keydown", event => {
    if (event.key === "Enter") $("#enter").click();
});

// NAVIGATION
function showPage(name) {
    $$(".page").forEach(section => {
        section.classList.toggle(
            "shown",
            section.id === "page-" + name
        );
    });

    $$(".nav").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === name
        );
    });

    $("#nav").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (name === "games") showGame("quiz");
}

$$("[data-page]").forEach(button => {
    button.onclick = event => {
        event.preventDefault();
        showPage(button.dataset.page);
    };
});

$$("[data-go]").forEach(button => {
    button.onclick = () => showPage(button.dataset.go);
});

$("#menuToggle").onclick = () => {
    $("#nav").classList.toggle("open");
};

// SNOW
function createSnow() {
    const snow = $("#snow");

    for (let i = 0; i < 25; i++) {
        const flake = document.createElement("i");

        flake.textContent = "❄";
        flake.style.position = "absolute";
        flake.style.left = Math.random() * 100 + "%";
        flake.style.top = "-20px";
        flake.style.color = "white";
        flake.style.animation = `snowfall ${8 + Math.random() * 10}s linear infinite`;

        snow.appendChild(flake);
    }
}

createSnow();

// PHOTO GALLERY
const captions = [
    "Your lovely smile",
    "Simply you",
    "A little sunshine",
    "One of a kind",
    "Always special"
];

async function renderFeatured() {
    const all = await getRecords();
    const photos = all.filter(item => item.kind === "featured");

    $("#featured").innerHTML = "";

    for (let i = 0; i < 5; i++) {
        const photo = photos.find(item => item.slot === i);
        const card = document.createElement("article");
        card.className = "photo-card";

        if (photo) {
            const url = URL.createObjectURL(photo.blob);

            card.innerHTML = `
                <img src="${url}" alt="Ellay">
                <h3>${captions[i]}</h3>
                <p>A little moment worth keeping ♡</p>
                <button class="remove">Remove</button>
            `;

            card.querySelector(".remove").onclick = async () => {
                await deleteRecord(photo.id);
                renderFeatured();
            };
        } else {
            card.innerHTML = `
                <div class="photo-empty">♡</div>
                <h3>${captions[i]}</h3>
                <p>A little moment worth keeping ♡</p>
            `;
        }

        $("#featured").appendChild(card);
    }
}

$("#featuredUpload").onchange = async event => {
    const files = [...event.target.files]
        .filter(file => file.type.startsWith("image/"))
        .slice(0, 5);

    const oldPhotos = (await getRecords())
        .filter(item => item.kind === "featured");

    for (const old of oldPhotos) {
        await deleteRecord(old.id);
    }

    for (let i = 0; i < files.length; i++) {
        await saveRecord({
            kind: "featured",
            slot: i,
            blob: files[i]
        });
    }

    await renderFeatured();
    toast("Your photos have been saved ♡");
};

// MEMORY GALLERY
$("#memoryUpload").onchange = event => {
    pendingMemories = [...event.target.files];
};

$("#addMemory").onclick = async () => {
    if (!pendingMemories.length) {
        toast("Choose photos first!");
        return;
    }

    for (const file of pendingMemories) {
        await saveRecord({
            kind: "memory",
            blob: file,
            caption: $("#memoryCaption").value || "A special memory ♡",
            date: $("#memoryDate").value || new Date().toLocaleDateString()
        });
    }

    pendingMemories = [];
    $("#memoryUpload").value = "";
    $("#memoryCaption").value = "";

    renderMemories();
    toast("Memory saved ♡");
};

async function renderMemories() {
    const all = await getRecords();
    const memories = all.filter(item => item.kind === "memory");

    $("#memories").innerHTML = "";

    memories.forEach(memory => {
        const url = URL.createObjectURL(memory.blob);
        const card = document.createElement("article");

        card.className = "memory-card";
        card.innerHTML = `
            <img src="${url}" alt="Memory">
            <h3>${memory.caption}</h3>
            <small>${memory.date}</small>
            <br>
            <button class="remove">Delete</button>
        `;

        card.querySelector(".remove").onclick = async () => {
            await deleteRecord(memory.id);
            renderMemories();
        };

        $("#memories").appendChild(card);
    });
}

// VIDEO UPLOAD
$("#videoUpload").onchange = async event => {
    for (const file of event.target.files) {
        await saveRecord({
            kind: "video",
            blob: file,
            name: file.name
        });
    }

    renderVideos();
    event.target.value = "";
};

async function renderVideos() {
    const all = await getRecords();
    const videos = all.filter(item => item.kind === "video");

    $("#videos").innerHTML = "";

    videos.forEach(video => {
        const url = URL.createObjectURL(video.blob);
        const item = document.createElement("div");

        item.className = "media-item video-item";

        item.innerHTML = `
            <div style="width:100%">
                <video controls src="${url}"></video>
                <p>${video.name}</p>
                <button class="remove">Delete</button>
            </div>
        `;

        item.querySelector("button").onclick = async () => {
            await deleteRecord(video.id);
            renderVideos();
        };

        $("#videos").appendChild(item);
    });
}

// MUSIC UPLOAD AND PLAYER
$("#audioUpload").onchange = async event => {
    for (const file of event.target.files) {
        await saveRecord({
            kind: "audio",
            blob: file,
            name: file.name
        });
    }

    renderTracks();
    event.target.value = "";
};

async function renderTracks() {
    const all = await getRecords();

    tracks = all.filter(item => item.kind === "audio");

    $("#tracks").innerHTML = "";

    tracks.forEach((track, index) => {
        const item = document.createElement("div");

        item.className = "media-item";

        item.innerHTML = `
            <span>♫ ${track.name}</span>
            <button>Play</button>
            <button>×</button>
        `;

        item.children[1].onclick = () => playTrack(index);

        item.children[2].onclick = async () => {
            await deleteRecord(track.id);
            renderTracks();
        };

        $("#tracks").appendChild(item);
    });
}

function playTrack(index) {
    if (!tracks[index]) return;

    const audio = $("#audio");

    if (audioUrl) URL.revokeObjectURL(audioUrl);

    currentTrack = index;
    audioUrl = URL.createObjectURL(tracks[index].blob);

    audio.src = audioUrl;
    $("#trackTitle").textContent = tracks[index].name;

    audio.play().catch(() => {});
}

$("#play").onclick = () => {
    const audio = $("#audio");

    if (!audio.src && tracks.length) {
        playTrack(0);
    } else if (audio.paused) {
        audio.play();
    } else {
        audio.pause();
    }
};

$("#prev").onclick = () => {
    if (tracks.length) {
        playTrack((currentTrack - 1 + tracks.length) % tracks.length);
    }
};

$("#next").onclick = () => {
    if (tracks.length) {
        playTrack((currentTrack + 1) % tracks.length);
    }
};

// LOVE LETTER
$("#openLetter").onclick = () => {
    $("#letter").classList.remove("hidden");
    $("#openLetter").classList.add("hidden");
};

// SECRET PAGE
$("#unlockSecret").onclick = () => {
    if ($("#secretPass").value === "ILOVEYOU") {
        $("#secretMessage").classList.remove("hidden");
        $("#secretError").textContent = "";
    } else {
        $("#secretError").textContent = "Try again ♡";
    }
};

// FINAL GIFT
$("#finalButton").onclick = () => {
    $("#finalMessage").classList.remove("hidden");
    $("#finalButton").textContent = "Your gift is open ♡";
};

// GAMES
let activeGame = "quiz";
let questionIndex = 0;
let score = 0;

const questions = [
    {
        question: "What makes a moment special?",
        answers: ["Being together", "A fancy place", "A big present"],
        correct: 0
    },
    {
        question: "What matters in a relationship?",
        answers: ["Kindness", "Always winning", "Never talking"],
        correct: 0
    },
    {
        question: "What is this website made with?",
        answers: ["Care and love", "Homework", "Magic beans"],
        correct: 0
    }
];

function showGame(type) {
    activeGame = type;

    $$(".game-tabs button").forEach(button => {
        button.classList.toggle(
            "selected",
            button.dataset.game === type
        );
    });

    if (type === "quiz") {
        questionIndex = 0;
        score = 0;

        $("#game").innerHTML = `
            <h3>♡ Love Quiz</h3>
            <p>Answer three sweet questions!</p>
            <button class="btn primary" id="startQuiz">Start</button>
        `;

        $("#startQuiz").onclick = showQuestion;
    }

    if (type === "match") {
        startMatch();
    }

    if (type === "words") {
        startWords();
    }

    if (type === "catch") {
        startCatch();
    }
}

$$("[data-game]").forEach(button => {
    button.onclick = () => showGame(button.dataset.game);
});

function showQuestion() {
    if (questionIndex >= questions.length) {
        $("#game").innerHTML = `
            <h3>You're wonderful! ♡</h3>
            <p>Your score: ${score}/${questions.length}</p>
            <button class="btn primary" onclick="showGame('quiz')">
                Play again
            </button>
        `;
        return;
    }

    const question = questions[questionIndex];

    $("#game").innerHTML = `
        <p>QUESTION ${questionIndex + 1}</p>
        <h3>${question.question}</h3>
        <div class="answers">
            ${question.answers.map((answer, index) =>
                `<button data-answer="${index}">${answer}</button>`
            ).join("")}
        </div>
        <p id="feedback"></p>
    `;

    $$("[data-answer]").forEach(button => {
        button.onclick = () => {
            const correct =
                Number(button.dataset.answer) === question.correct;

            if (correct) score++;

            $("#feedback").textContent =
                correct ? "Correct! ♡" : "Good try! ♡";

            $$("[data-answer]").forEach(b => b.disabled = true);

            const next = document.createElement("button");
            next.className = "btn primary";
            next.textContent = "Next";

            next.onclick = () => {
                questionIndex++;
                showQuestion();
            };

            $("#game").appendChild(next);
        };
    });
}

function startMatch() {
    const symbols = ["♡", "🎁", "⭐", "❄", "♡", "🎁", "⭐", "❄"]
        .sort(() => Math.random() - 0.5);

    let first = null;
    let matched = 0;
    let locked = false;

    $("#game").innerHTML = `
        <h3>Memory Match</h3>
        <p>Find all matching pairs!</p>
        <p id="matchScore">Pairs: 0/4</p>
        <div class="match-grid">
            ${symbols.map((symbol, index) =>
                `<button class="match-card" data-index="${index}" data-symbol="${symbol}">?</button>`
            ).join("")}
        </div>
        <button class="btn soft" id="restartMatch">Restart</button>
    `;

    $$(".match-card").forEach(button => {
        button.onclick = () => {
            if (locked || button.classList.contains("open")) return;

            button.textContent = button.dataset.symbol;
            button.classList.add("open");

            if (!first) {
                first = button;
                return;
            }

            if (first.dataset.symbol === button.dataset.symbol) {
                first.disabled = true;
                button.disabled = true;
                first = null;
                matched++;

                $("#matchScore").textContent = `Pairs: ${matched}/4`;

                if (matched === 4) {
                    $("#matchScore").textContent = "You won! ♡";
                }
            } else {
                locked = true;
                const previous = first;
                first = null;

                setTimeout(() => {
                    previous.textContent = "?";
                    button.textContent = "?";
                    previous.classList.remove("open");
                    button.classList.remove("open");
                    locked = false;
                }, 800);
            }
        };
    });

    $("#restartMatch").onclick = startMatch;
}

function startWords() {
    const words = ["You", "make", "ordinary", "moments", "feel", "special"];
    const shuffled = [...words].sort(() => Math.random() - 0.5);
    const selected = [];

    $("#game").innerHTML = `
        <h3>Complete the message ♡</h3>
        <p>Arrange the words into a sweet sentence.</p>
        <div class="wordbank">
            ${shuffled.map(word =>
                `<button>${word}</button>`
            ).join("")}
        </div>
        <p id="wordResult">Your sentence:</p>
        <button class="btn primary" id="checkWords">Check answer</button>
        <button class="btn soft" id="restartWords">Restart</button>
    `;

    $$(".wordbank button").forEach(button => {
        button.onclick = () => {
            if (button.disabled) return;

            selected.push(button.textContent);
            button.disabled = true;

            $("#wordResult").textContent =
                "Your sentence: " + selected.join(" ");
        };
    });

    $("#checkWords").onclick = () => {
        const answer = selected.join(" ");

        $("#wordResult").textContent =
            answer === words.join(" ")
                ? "Perfect! You made a lovely message. ♡"
                : "Try again! ♡";
    };

    $("#restartWords").onclick = startWords;
}

let catchInterval;

function startCatch() {
    let score = 0;
    let time = 15;

    $("#game").innerHTML = `
        <h3>Catch the hearts 💗</h3>
        <p>Score: <b id="catchScore">0</b></p>
        <p>Time: <b id="catchTime">15</b> seconds</p>
        <div class="catch-area" id="catchArea"></div>
        <button class="btn soft" id="stopCatch">Stop</button>
    `;

    const area = $("#catchArea");

    const spawn = setInterval(() => {
        const heart = document.createElement("button");

        heart.className = "catch-heart";
        heart.textContent = "💗";
        heart.style.position = "absolute";
        heart.style.left = Math.random() * 85 + "%";
        heart.style.top = Math.random() * 75 + "%";

        heart.onclick = () => {
            score++;
            $("#catchScore").textContent = score;
            heart.remove();
        };

        area.appendChild(heart);

        setTimeout(() => heart.remove(), 900);
    }, 500);

    catchInterval = setInterval(() => {
        time--;
        $("#catchTime").textContent = time;

        if (time <= 0) {
            clearInterval(spawn);
            clearInterval(catchInterval);
            area.innerHTML = "Time's up! ♡";
        }
    }, 1000);

    $("#stopCatch").onclick = () => {
        clearInterval(spawn);
        clearInterval(catchInterval);
        area.innerHTML = `You caught ${score} hearts! ♡`;
    };
}

// BACKUP
$("#exportData").onclick = async () => {
    const records = await getRecords();
    const backup = [];

    for (const record of records) {
        const data = await record.blob.arrayBuffer();
        const bytes = new Uint8Array(data);

        let binary = "";

        for (let i = 0; i < bytes.length; i += 0x8000) {
            binary += String.fromCharCode(
                ...bytes.subarray(i, i + 0x8000)
            );
        }

        backup.push({
            kind: record.kind,
            name: record.name,
            slot: record.slot,
            caption: record.caption,
            date: record.date,
            mime: record.blob.type,
            data: btoa(binary)
        });
    }

    const blob = new Blob(
        [JSON.stringify(backup)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "ellay-media-backup.json";
    link.click();

    URL.revokeObjectURL(url);
};

$("#clearData").onclick = async () => {
    if (confirm("Delete all saved photos, videos and music?")) {
        await clearRecords();

        renderFeatured();
        renderMemories();
        renderVideos();
        renderTracks();

        toast("Saved media deleted.");
    }
};

// START DATABASE
(async function initialize() {
    try {
        db = await openDB();

        $("#dbStatus").textContent =
            "Your local media database is ready.";

        await renderFeatured();
        await renderMemories();
        await renderVideos();
        await renderTracks();

    } catch (error) {
        $("#dbStatus").textContent =
            "Could not open storage: " + error.message;
    }
})();
