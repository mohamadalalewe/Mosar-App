
document.addEventListener("DOMContentLoaded",() => {
    lucide.createIcons();
    function getTodayDate () {
        return new Date().toLocaleDateString("de-De", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    }
//===================================================================================================
//1. Navigation / Seeiten-Routing
//===================================================================================================
const navButtons = document.querySelectorAll(".nav-item");
const pages = document.querySelectorAll(".app-page");
const appTitle = document.getElementById("app-title");

function switchpage (targetPageId, pageTitle)  {
    // 1. Alle Seiten verstecken ( active-Kalsse entfernen)
    pages.forEach(page => {
        page.classList.remove("active");
    });
    // 2. Die gewünschte Seite anzeigen (active-Klasse hinzufügen)
    const activePage = document.getElementById(targetPageId);
    if (activePage) {
        activePage.classList.add("active");
    }
    // 3. Aktivitäts-Status der Navigation-Buttons optisch aktusalisieren
    navButtons.forEach(btn => btn.classList.remove("active"));

    // 4. Titel in der Kopfzeile änderen
    if (appTitle) appTitle.textContent = pageTitle;
}
navButtons.forEach(button => {
    button.addEventListener("click", () => {
        const targetPage = button.getAttribute("data-page");
        const pageTitle = button.getAttribute("data-title") || "Mosar-App";

        if (targetPage) {
            // Ruft die Funktion direkt mit der ID aus Dem HTML auf ( z.B "page-start" oder "page-familie")
            switchpage("page-" + targetPage, pageTitle);
        }
        // Geklickten Button optisch hervorheben
        button.classList.add("active");
    });
});
        
//  Initiale Ansicht beim Start ( Startseite zeigen ,  Rst verstecken)
switchpage("page-start","Start");

//==== Dashboard Upgeade ( Navigation + Berüßung)===
window.openTab = function(tabName) {
    const titles = {
        finanzen: "Finanzen",
        einkaufen: "Einkaufen",
        kalender: "Kalender",
        ziel: "Ziel"
    };
    // Seite wechseln
    switchpage("page-" + tabName, titles[tabName] || "Mosar-App");

    // Passenden Nav-Button unten aktivieren
    const activeBtn = document.querySelector(`.nav-item[data-page="${tabName}"]`);
    if (activeBtn) activeBtn.classList.add("active");
};

function updateDashboardHeader () {
    const greetingEl = document.getElementById("dash-greeting");
    const dateSubEl = document.getElementById("dash-date-sub");
    const now = new Date();
    const hour = now.getHours();

    if (greetingEl) {
        if (hour < 11) greetingEl.textContent = "Guten Morgen!";
        else if (hour < 18) greetingEl.textContent = "Guten Tag!";
        else greetingEl.textContent = "Guten Abend!";
    }
    if (dateSubEl) {
        const options = {weekday: "long", day: "numeric", month: "long"};
        dateSubEl.textContent = now.toLocaleDateString("de-DE", options);
    }
 }
 updateDashboardHeader();
 //=========================================================================================
// Cloud-SYNC & Live-Benachrichtigungen
//=========================================================================================

// Gibt den aktullen Familien-Ordner in Firebase zurück (z.B. families/FAM-x7K23)
function getFamilyRef() {
    const code = localStorage.getItem("activeFamilyCode") || "default_solo";
    return db.collection("families").doc(code);
}

// Sendt eine Live-Benachrichtigung an den Partnter ( erscheint unter "Aktzelle Aktivitäten")
function sendActivityNotification(text) {
    const mode = localStorage.getItem("appMode") || "solo";
    if (mode !== "couple") return; // Im Allein-Modus keine Partner-Melung nötig

    const user = firebase.auth().currentUser;
    const sender = user ? user-email.split("@")[0] : "Partner";

    getFamilyRef().collection("activities").add({
        message: `${sender}: ${text}`,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        timeStr: new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"})
    });
}
// Hört in Echtzeit auf neue Einträge des Partners
function listenToActivities() {
    const feed = document.getElementById("activity-feed");
    const badge = document.getElementById("notif-badge");
    if (!feed || !badge) return;

    getFamilyRef().collection("activities")
    .orderBy("timestamp", "desc")
    .limit(10)
    .onSnapshot((snapshot) => {
        badge.innerText = snapshot.size;
           snapshot.docChanges().forEach((change) => {
       if (change.type === "added") {
         const msgData = change.doc.data();
         const currentUser = firebase.auth().currentUser;
         const myName = currentUser ? currentUser.email.split("@")[0] : "";
         if (msgData.message && !msgData.message.startsWith(myName + ":")) {
           if ("Notification" in window && Notification.permission === "granted") {
             navigator.serviceWorker.ready.then((reg) => {
               reg.showNotification("Mosar-App", {
                 body: msgData.message,
                 icon: "icon-512.jpg",
                 vibrate: [200, 100, 200]
               });
             });
           }
         }
       }
     });

        if (snapshot.empty) {
            feed.innerHTML = `<p class="empty-text">Noch keine neuen Aktivitäten.</span>`;
            return;
        }
        feed.innerHTML = "";
        snapshot.forEach((doc) => {
            const data = doc.data();
            const div = document.createElement("div");
            div.className = "activity-item";
            div.innerText = `${data.timeStr || ""} Uhr - ${data.message}`;
            feed.appendChild(div);
        });
    });
}
//====================================================================================================
// 2. Einkaufliste Modul
//====================================================================================================
const todoInput = document.getElementById("todo-input");
const btnAddTodo = document.getElementById("btn-add-todo");
const shoppingList = document.getElementById("shopping-list");

// Farben für die bunten Produckt-Chips
const chipColors = ["#E91E63","#9C27B0","#2196F3","#009688","#4CAF50","#FF9800","#FF5722"];

// Basis-Vorschläge für den Haushalt
const standardProducts = [
    "Milch","Mehl", "Müsli", "Mineralwasser", "Marmelade", "Mandarinen", "Brot", "Brötchen","Butter","Bananen", "Birnen",
    "Eier", "Erdbeeren", "Essig","Eis", "Käse","Kaffee","Kartoffeln","Karotten","Ketchup","Kekse","Nudeln", "Nutella","Nüsse",
    "Obst","Olivenöl","Orangensaft","Reis","Rahm","Rucola","Salz","Schokolade","Saft","Suppe","Tomaten","Toast","Tee","Thunfisch",
    "Wurst","Wasser","Weintrauben","Zucker","Zwiebeln","Zitronen","Windeln","Fechttücher","Wundenschuzcreme","Babynahrung","Shampoo",
    "Seife","Duschgel","Zahnpasta","Zahnbürste","Toilettenpapier","Taschentücher","Wattestäbchen","Deo","Müllbeutel","Küchenrolle",
    "Waschmittel","Weichspüler","Spülmittel","Spülmaschinentabs","Allzweckreiniger","Galsreiniger","Schwämme","Backpapier","Alufolie",
    "Frischhaltefolie","Fleisch","Fisch","Hähnchen","Gefriebeutel","Wassermelone"
];

//Gespeicherte  Daten aus dem Browser laden
let shoppingItems = JSON.parse(localStorage.getItem("myShoppingList")) || [];
let customProducts = JSON.parse(localStorage.getItem("myProductSuggestions")) || [];

// 1. Vorschlagsliste (Autocmplete) aufbauen
function loadProductSuggestions() {
    const datalist = document.getElementById("produkt-vorschlaege");
    if (!datalist) return;

    datalist.innerHTML = "";
    const allSuggestions = [...new Set([...standardProducts, ...customProducts])].sort();

    allSuggestions.forEach(product => { 
        const option = document.createElement("option");
        option.value = product;
        datalist.appendChild(option);
    });
}


// 2. Neue eigene Wörter für zukünftige Vorschläge merken
function saveNewSuggestion(word) {
    const cleanWord = word.trim();
    if (!cleanWord) return;

    const alreadyKonwn = [...standardProducts, ...customProducts]
    .some(item => item.toLowerCase() === cleanWord.toLowerCase());

    if (!alreadyKonwn) {
        customProducts.push(cleanWord);
        localStorage.setItem("myProductSuggestions", JSON.stringify(customProducts));
        loadProductSuggestions();
    }
}

// 3. Einkaufsliste auf dem Bildschirm anzeigen
function renderShoppingList() {
    if (!shoppingList) return;
    shoppingList.innerHTML = "";

    if (shoppingItems.length === 0) {
        shoppingList.innerHTML = `<p style="color: #888;">Die Einkaufsliste ist aktuell leer.</p>`;
        return;
    }

    shoppingItems.forEach((item, index) => {
        const chip = document.createElement("div");
        chip.className = "shopping-chip";
        chip.style.backgroundColor = item.color;

        chip.innerHTML = `
        <span>${item.name}</span>
        <button onclick="removeShoppingItem(${index})" title="Entfernen">x</button>
        `;
        shoppingList.appendChild(chip);
    });
}

// 4. Produkthinzufügen
// 4. Produkthinzufügen
function addShoppingItem(nameText) {
  const name = nameText.trim();
  if (name === "") return;

  const randomColor = chipColors[Math.floor(Math.random() * chipColors.length)];

  shoppingItems.push({ name: name, color: randomColor });
  localStorage.setItem("myShoppingList", JSON.stringify(shoppingItems));

  saveNewSuggestion(name);
  renderShoppingList();

  // NEU: Button kurz verändern als Bestätigung
  if (btnAddTodo) {
    btnAddTodo.innerHTML = '<span>✓ Hinzugefügt!</span>';
    btnAddTodo.style.backgroundColor = "#ffffff";
    btnAddTodo.style.color = "#07140e";

    setTimeout(() => {
      btnAddTodo.innerHTML = '<i data-lucide="shopping-cart"></i><span>Produkt hinzufügen</span>';
      btnAddTodo.style.backgroundColor = "";
      btnAddTodo.style.color = "";
      if (window.lucide) lucide.createIcons(); // Stellt das Einkaufswagen-Icon wieder her
    }, 900);
  }
}

// Events für Button & Enter-Tatste
if (btnAddTodo && todoInput) {
    btnAddTodo.addEventListener("click", () => {
        addShoppingItem(todoInput.value);
        todoInput.value = "";
    });

    todoInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            addShoppingItem(todoInput.value);
            todoInput.value= "";
        }
    });
}

// Globale Funktion für Klicka im HTML
window.removeShoppingItem = function(index) {
    shoppingItems.splice(index, 1);
    localStorage.setItem("myShoppingList", JSON.stringify(shoppingItems));
    renderShoppingList();
};
window.quickAdd = function(productName) {
    addShoppingItem(productName);
};
// Beim Laden der Seite starten
loadProductSuggestions();
renderShoppingList();
// Schnell-Vorschläge im Einkaufen-Tab ein-/ausklappen
const toggleTagsBtn = document.getElementById("toggle-tags-btn");
const quickTagsWrapper = document.getElementById("quick-tags-wrapper");

if (toggleTagsBtn && quickTagsWrapper) {
    toggleTagsBtn.addEventListener("click", () => {
        const isHidden = quickTagsWrapper.style.display === "none";
        quickTagsWrapper.style.display = isHidden ? "block" : "none";
        toggleTagsBtn.textContent = isHidden
            ? "▲ Schnell-Vorschläge ausblenden"
            : "⚡ Schnell-Vorschläge anzeigen";
    });
}


//===================================================================================================
// 3. Kalender Modul
//====================================================================================================

//======================================================================================================
// 4. Finanzen Modul
//======================================================================================================
const finDesc = document.getElementById("fin-desc");
const finAmount = document.getElementById("fin-amount");
const finType = document.getElementById("fin-type");
const finDate = document.getElementById("fin-date");
const finInterval = document.getElementById("fin-interval");
const btnAddTransaction = document.getElementById("btn-add-transaction");
const transactionList = document.getElementById("transaction-list");
const dashFinances = document.getElementById("dash-finances");


const finTotalIn = document.getElementById("fin-total-in");
const finTotalOut = document.getElementById("fin-total-out");
const finBalance = document.getElementById("fin-balance");

//Heutiges Datum als Standard setzten
if (finDate) {
    finDate.value = new Date().toISOString().split("T")[0];
}

// Gespeicherte Transaktionen laden
let transactions = JSON.parse(localStorage.getItem("mosar_finances")) || [];
function formatEuro(num) {
    return num.toFixed(2).replace(".",",") + "€";
}

function formatDatumDeutsch(dateStr) {
    if (!dateStr) return "";
    const [year, month, day] = dateStr.split("-");
    return `${day}.${month}.${year}`;
}
function calculateNextDate(dateStr, interval) {
    const d = new Date(dateStr + "T12:00:00");
    if (interval === "weekly") d.setDate(d.getDate() + 7);
    if (interval === "monthly") d.setMonth(d.getMonth() + 1);
    if (interval === "yearly") d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split("T")[0];
}

function processRecurringTransactions() {
    const today = new Date().toISOString().split("T")[0];
    let changed = false;

    transactions.forEach(tx => {
        if (tx.interval && tx.interval !== "none") {
            let nextDate = tx.nextRunDate || calculateNextDate(tx.date, tx.interval);
            while (nextDate <= today) {
                transactions.push({
                    desc: tx.desc,
                    amount: tx.amount,
                    type: tx.type,
                    date: nextDate,
                    interval: "none"
                });
                nextDate = calculateNextDate(nextDate, tx.interval);
                changed = true;
            }
            tx.nextRunDate = nextDate;
        }
    });

    if (changed) {
        localStorage.setItem("mosar_finances", JSON.stringify(transactions));
    }
}


function renderFinances() {
    let einnahmen = 0;
    let ausgaben = 0;

    // Nach Datum sotieren ( neueste Buchung gazn oeben)
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    if (transactionList) {
        transactionList.innerHTML = "";
        if (transactions.length === 0) {
            transactionList.innerHTML = `<p class="emppty-text">Noch keine Buchungen vorhanden.</p>`;
        }
    }

    transactions.forEach((tx, index) => {
        if (tx.type === "plus") einnahmen += tx.amount;
        else ausgaben += tx.amount;

        if (transactionList) {
            const div = document.createElement("div");
            div.className = `transaction-item ${tx.type === "plus" ? "income" : "expense"}`;

             let repeatBadge = "";
             const repeatSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0cfd2c"
             stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round style="vertical-align: -2px; margin-right: 13px;"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`;

             const calSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round"
             stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px;"><rect x="3" y="4" width="18" height="18" rx="3" ry="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;

             if (tx.interval === "monthly") {
                repeatBadge = `<span class="tx-badge">${repeatSvg} Monatlich</span>`;
             } else if (tx.interval === "weekly") {
                repeatBadge = `<span class="tx-badge">${repeatSvg}Wöchentlich</span>`;
             } else if (tx.interval === "yearly") {
                repeatBadge = `<span class="tx-badge">${repeatSvg}Jährlich</span>`;
             }   

             div.innerHTML = `
             <div class="tx-info">
             <strong>${tx.desc}${repeatBadge}</strong>
             <span class="tx-date">${calSvg}${formatDatumDeutsch(tx.date)}</span>
             </div>
             <div class="tx-right">
             <strong class="${tx.type === "plus" ? "text-green" : "text-red"}">
             ${tx.type === "plus" ? "+" : "-"}${formatEuro(tx.amount)}
             </strong>
             <button type="button" class="btn-del-tx" onclick="deleteTransaction(${index})" title="Löschen">X</button>
             </div>
             `;
            transactionList.appendChild(div);
        }
    });

    const uebrig = einnahmen - ausgaben;

    // 3er-Übersicht aktualisieren
    if (finTotalIn) finTotalIn.textContent = "+" + formatEuro(einnahmen);
    if (finTotalOut) finTotalOut.textContent = "-" + formatEuro(ausgaben);
    if (finBalance) {
        finBalance.textContent = formatEuro(uebrig);
        finBalance.style.color = uebrig >= 0 ? "#34d399" : "#f87171";
    }

    // Startseite ("Finanzen Heute" ) aktualisieren
    if (dashFinances) {
        dashFinances.textContent = formatEuro(uebrig);
        dashFinances.className = uebrig >= 0 ? "balance-display positive" : "balance-display negative";
    }
}

window.deleteTransaction = function(index) {
    transactions.splice(index, 1);
    localStorage.setItem("mosar_finances", JSON.stringify(transactions));
    renderFinances();
};

if (btnAddTransaction) {
    btnAddTransaction.addEventListener("click", () => {
        const desc = finDesc.value.trim();
        const amount = parseFloat(finAmount.value);
        const type = finType.value;
        const date = finDate && finDate.value ? finDate.value : new Date().toISOString().split("T")[0];
            const interval = finInterval ? finInterval.value : "none";

        if (desc === "" || isNaN(amount) || amount <= 0) {
          alert("Bitte fülle Verwendungszweck und Betrag aus!");
          return;
        }

        const nextRunDate = interval !== "none" ? calculateNextDate(date, interval) : null;
        transactions.push({ desc, amount, type, date, interval, nextRunDate });
        localStorage.setItem("mosar_finances", JSON.stringify(transactions));

        finDesc.value = "";
        finAmount.value = "";
        if (finDate) finDate.value = new Date().toISOString().split("T")[0];
        if (finInterval) finInterval.value = "none";
        processRecurringTransactions();
        renderFinances();
           const originalText = btnAddTransaction.textContent;
      btnAddTransaction.textContent = "✓ Transaktion gebucht!";
      btnAddTransaction.style.background = "#16a34a";
      btnAddTransaction.style.color = "#fff";

      setTimeout(() => {
        btnAddTransaction.textContent = originalText;
        btnAddTransaction.style.background = "";
        btnAddTransaction.style.color = "";
      }, 1500);


    });
}
processRecurringTransactions();
renderFinances();


//================================================================================================================================
// 5. Goal / Ziel Tracker Modul
//=================================================================================================================================
const goalTitleInput = document.getElementById("goal-title");
const goalCurrentInput = document.getElementById("goal-current");
const goalTargetInput = document.getElementById("goal-target");
const btnSaveGoal = document.getElementById("btn-save-goal");

const viewGoalTitle = document.getElementById("view-goal-title");
const viewGoalPercent = document.getElementById("view-goal-percent");
const viewGoalBar = document.getElementById("view-goal-bar");

const goalIntervalSelect = document.getElementById("goal-interval");
const goalDurationLabel = document.getElementById("goal-duration-label");
const goalDurationInput = document.getElementById("goal-duration");
const viewGoalSaved = document.getElementById("view-goal-saved");
const viewGoalRate = document.getElementById("view-goal-rate");
const durationGroup = document.getElementById("duration-group");



 if (goalIntervalSelect && goalDurationLabel && goalDurationInput) {
    const intervalConfig = {
        daily: {
            label: "in wie vielen Tagen möchtest du das erreichen?",
            placeholder: "z. B. 30",
            unit: "Tage"
        },
        weekly: {
            label: "In wie vielen Wochen möchtest du das erreichen?",
            placeholder: "z. B. 12",
            unit: "Wochen"
        },
        monthly: {
            label: "In wie vielen Monaten möchtest du das erreichen?",
            placeholder: "z. B. 5",
            unit: "Monate"
        },
        yearly: {
            label: "In wie vielen Jahren möchtest du das erreichen?",
            placeholder: "z. B. 2",
            unit: "Jahre"
        }
    };
    goalIntervalSelect.addEventListener("change", () => {
        const cfg = intervalConfig[goalIntervalSelect.value] || intervalConfig.monthly;
        goalDurationLabel.textContent = cfg.label;
        goalDurationInput.placeholder = cfg.placeholder;
        if (durationGroup) durationGroup.dataset.unit = cfg.unit;
    });
 }
 let activeGoal = JSON.parse(localStorage.getItem("mosarGoalHistory")) || null;
 // --- Universelles Kategorie-Ziel, Fortschritts-Ring & Streak ---
  const goalCategories = {
    abnehmen: {
      badge: "🏃 Abnehmen & Fitness",
      title: "Wunschgewicht erreichen",
      unit: "kg",
      targetPlaceholder: "z.B. 8",
      currentPlaceholder: "z.B. 1.5",
      interval: "weekly",
      steps: [0.5, 1, 2],
      quotes: [
        "Jedes Gramm zählt – dein Körper wird es dir danken!",
        "Starker Start! Bleib dran, die Routine greift!",
        "Halbzeit geknackt! Du fühlst dich sicher schon leichter!",
        "Endspurt! Nur noch wenige Kilos bis zum Wunschgewicht!",
        "GESCHAFFT! Du hast dein Abnehm-Ziel durchgezogen!"
      ]
    },
    renovieren: {
      badge: "🏠 Wohnung renovieren",
      title: "Wohnung verschönern",
      unit: "€",
      targetPlaceholder: "z.B. 2500",
      currentPlaceholder: "z.B. 500",
      interval: "monthly",
      steps: [50, 100, 25],
      quotes: [
        "Stück für Stück zum Traum-Zuhause!",
        "Die Basis steht – weiter so!",
        "Über die Hälfte der Renovierung ist finanziert!",
        "Fast fertig – bald glänzt die Wohnung!",
        "PROJEKT FERTIG! Deine Renovierung ist komplett!"
      ]
    },
    auto: {
      badge: "🚗 Auto kaufen",
      title: "Neues Auto",
      unit: "€",
      targetPlaceholder: "z.B. 8000",
      currentPlaceholder: "z.B. 1500",
      interval: "monthly",
      steps: [100, 250, 500],
      quotes: [
        "Jeder Euro bringt dich näher ans Steuer!",
        "Guter Start – dein Traumauto rückt näher!",
        "Halbzeit! Der Schlüssel ist schon in Sicht!",
        "Endspurt! Bald drehst du die erste Runde!",
        "GESCHAFFT! Zeit für dein neues Auto!"
      ]
    },
    urlaub: {
      badge: "✈️ Urlaub machen",
      title: "Traumurlaub",
      unit: "€",
      targetPlaceholder: "z.B. 1500",
      currentPlaceholder: "z.B. 300",
      interval: "monthly",
      steps: [25, 50, 100],
      quotes: [
        "Sonne, Strand und Erholung warten auf dich!",
        "Die Reisekasse wächst – weiter so!",
        "Halbzeit! Der Koffer kann bald gepackt werden!",
        "Fast am Ziel – die Vorfreude steigt!",
        "URLAUBSREIF! Dein Reiseziel ist komplett erreicht!"
      ]
    },
    gewohnheit: {
      badge: "🔥 Gewohnheit / Challenge",
      title: "30 Tage Challenge",
      unit: "Tage",
      targetPlaceholder: "z.B. 30",
      currentPlaceholder: "z.B. 3",
      interval: "weekly",
      steps: [1, 3, 7],
      quotes: [
        "Tag für Tag wirst du stärker!",
        "Starke Disziplin – brich die Kette nicht!",
        "Halbzeit! Die neue Gewohnheit sitzt langsam!",
        "Endspurt! Nichts kann dich mehr stoppen!",
        "LEGENDE! Du hast die komplette Challenge gemeistert!"
      ]
    },
    eigenes: {
      badge: "✨ Eigenes Ziel",
      title: "",
      unit: "Schritte",
      targetPlaceholder: "z.B. 100",
      currentPlaceholder: "z.B. 10",
      interval: "monthly",
      steps: [1, 5, 10],
      quotes: [
        "Fokus an – du schaffst das!",
        "Starker Fortschritt – bleib auf Kurs!",
        "Mehr als die Hälfte liegt hinter dir!",
        "Zielgerade! Zieh es jetzt durch!",
        "MEISTERLEISTUNG! Ziel zu 100 % erreicht!"
      ]
    }
  };

  let selectedCatKey = (activeGoal && activeGoal.catKey) || "abnehmen";
  const goalFormCard = document.getElementById("goal-form-card");
  const btnToggleGoalForm = document.getElementById("btn-toggle-goal-form");
  const goalUnitInput = document.getElementById("goal-unit");
  const groupGoalCurrent = document.getElementById("group-goal-current");
  const groupGoalTarget = document.getElementById("group-goal-target");
  const goalRing = document.getElementById("goal-ring");
  const viewGoalRingSub = document.getElementById("view-goal-ring-sub");
  const viewGoalCategoryBadge = document.getElementById("view-goal-category-badge");
  const goalQuickButtons = document.getElementById("goal-quick-buttons");
  const motivationText = document.getElementById("goal-motivation-text");
  const streakCountEl = document.getElementById("goal-streak-count");

  function applyCategoryToForm(catKey) {
    const cfg = goalCategories[catKey] || goalCategories.eigenes;
    selectedCatKey = catKey;

    document.querySelectorAll(".goal-cat-btn").forEach((b) => {
      const isAct = b.dataset.cat === catKey;
      b.style.borderColor = isAct ? "#6ee7b7" : "rgba(255,255,255,0.12)";
      b.style.background = isAct ? "rgba(110, 231, 183, 0.15)" : "rgba(255,255,255,0.04)";
    });

    if (goalTitleInput) goalTitleInput.value = cfg.title;
    if (goalUnitInput) goalUnitInput.value = cfg.unit;
    if (goalCurrentInput) goalCurrentInput.placeholder = cfg.currentPlaceholder;
    if (goalTargetInput) goalTargetInput.placeholder = cfg.targetPlaceholder;
    if (groupGoalCurrent) groupGoalCurrent.dataset.unit = cfg.unit;
    if (groupGoalTarget) groupGoalTarget.dataset.unit = cfg.unit;
    if (goalIntervalSelect) {
      goalIntervalSelect.value = cfg.interval;
      goalIntervalSelect.dispatchEvent(new Event("change"));
    }
  }

  document.querySelectorAll(".goal-cat-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyCategoryToForm(btn.dataset.cat));
  });

  if (goalUnitInput) {
    goalUnitInput.addEventListener("input", () => {
      const u = goalUnitInput.value.trim() || "";
      if (groupGoalCurrent) groupGoalCurrent.dataset.unit = u;
      if (groupGoalTarget) groupGoalTarget.dataset.unit = u;
    });
  }

  function renderUniversalGoalUI() {
    if (!activeGoal) return;
    const cfg = goalCategories[activeGoal.catKey || selectedCatKey] || goalCategories.eigenes;
    const unit = activeGoal.unit || cfg.unit || "";
    const cur = parseFloat(activeGoal.current) || 0;
    const tgt = parseFloat(activeGoal.target) || 1;
    const pct = Math.min(Math.round((cur / tgt) * 100), 100);
    const rem = Math.max(+(tgt - cur).toFixed(2), 0);

    if (viewGoalCategoryBadge) viewGoalCategoryBadge.textContent = cfg.badge;
    if (viewGoalTitle) viewGoalTitle.textContent = activeGoal.title;
    if (viewGoalPercent) viewGoalPercent.textContent = `${pct}%`;
    if (viewGoalRingSub) viewGoalRingSub.textContent = `${cur} / ${tgt} ${unit}`;
    if (goalRing) {
      goalRing.style.background = `conic-gradient(#6ee7b7 ${pct}%, rgba(255,255,255,0.08) ${pct}%)`;
    }
    if (viewGoalSaved) viewGoalSaved.textContent = `Geschafft: ${cur} ${unit} (Noch ${rem} ${unit})`;
    if (viewGoalRate) {
        const dur = parseFloat(activeGoal.duration) || 1;
        const intervalLabels ={
            daily: "Tag",
            weekly: "Woche",
            monthly: "Monat",
            yearly: "Jahr"
        };
        const perUnit = intervalLabels[activeGoal.interval] || "Monat";
        const rate = +(rem / dur).toFixed(2);
        viewGoalRate.textContent = `Benötigt: ${rate} ${unit} / ${perUnit}`;
    }
      if (streakCountEl) {
      let streak = 0;
      if (Array.isArray(activeGoal.history) && activeGoal.history.length > 0) {
        const uniqueDays = [...new Set(activeGoal.history.map(h => h.date))];

        if (activeGoal.interval === "daily") {
          const toISO = (d) => {
            if (!d) return "";
            if (d.includes(".")) {
              const [day, month, year] = d.split(".");
              return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
            }
            return d;
          };

          const sortedDates = uniqueDays.map(toISO).filter(Boolean).sort().reverse();
          const today = new Date();
          const yesterday = new Date(today);
          yesterday.setDate(today.getDate() - 1);

          const todayStr = today.toISOString().slice(0, 10);
          const yesterdayStr = yesterday.toISOString().slice(0, 10);
          const latestDate = sortedDates.at(0);

          if (latestDate === todayStr || latestDate === yesterdayStr) {
            streak = 1;
            let currentCheck = new Date(latestDate);
            for (let i = 1; i < sortedDates.length; i++) {
              currentCheck.setDate(currentCheck.getDate() - 1);
              if (sortedDates.at(i) === currentCheck.toISOString().slice(0, 10)) {
                streak++;
              } else {
                break;
              }
            }
          }
        } else {
          streak = uniqueDays.length;
        }
      }
      streakCountEl.textContent = streak;
    }

    // Passender Motivations-Spruch zur Kategorie
    if (motivationText && cfg.quotes) {
      let qIdx = 0;
      if (pct >= 100) qIdx = 4;
      else if (pct >= 75) qIdx = 3;
      else if (pct >= 50) qIdx = 2;
      else if (pct >= 15) qIdx = 1;
      motivationText.textContent = cfg.quotes[qIdx];
    }

    // Dynamische Schnell-Buttons (+0.5 kg, +100 €, +1 Tag usw.)
    if (goalQuickButtons && cfg.steps) {
      goalQuickButtons.innerHTML = cfg.steps.map((step) => `
        <button type="button" class="btn-dynamic-step" data-step="${step}" style="background: rgba(110, 231, 183, 0.14); border: 1px solid rgba(110, 231, 183, 0.45); color: #6ee7b7; padding: 10px 6px; border-radius: 10px; font-weight: 700; cursor: pointer;">
          + ${step} ${unit}
        </button>
      `).join("");

      goalQuickButtons.querySelectorAll(".btn-dynamic-step").forEach((sBtn) => {
        sBtn.addEventListener("click", () => {
          const addVal = parseFloat(sBtn.dataset.step) || 0;
          activeGoal.current = +(parseFloat(activeGoal.current || 0) + addVal).toFixed(2);
          if (!Array.isArray(activeGoal.history)) activeGoal.history = [];
          activeGoal.history.unshift({ date: getTodayDate(), amount: `${addVal} ${unit}` });
          localStorage.setItem("mosarGoalHistory", JSON.stringify(activeGoal));
          renderUniversalGoalUI();
          if (typeof renderGoalExtension === "function") renderGoalExtension();
        });
      });
    }
    const addBtn = document.getElementById("btn-add-rate");
    if (addBtn) {
        addBtn.textContent = pct >= 100 ? "🎉Neues Ziel starten" : "+Eigenen Fortschritt eintragen";
    }
  }

  if (btnToggleGoalForm && goalFormCard) {
    btnToggleGoalForm.addEventListener("click", () => goalFormCard.classList.toggle("hidden"));
  }
   const btnAddRate = document.getElementById("btn-add-rate");
  if (btnAddRate) {
    btnAddRate.addEventListener("click", () => {
      if (!activeGoal) return;
          const curPct = Math.min(Math.round(((parseFloat(activeGoal.current) || 0) / (parseFloat(activeGoal.target) || 1)) * 100), 100);
      if (curPct >= 100) {
        if (goalFormCard) goalFormCard.classList.remove("hidden");
        if (goalCurrentInput) goalCurrentInput.value = 0;
        goalFormCard?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const input = prompt(`Wie viel (${activeGoal.unit || "€"}) möchtest du hinzufügen?`);
      const addVal = parseFloat(input?.replace(",", "."));
      if (!addVal || addVal <= 0) return;

      activeGoal.current = +(parseFloat(activeGoal.current || 0) + addVal).toFixed(2);
      if (!Array.isArray(activeGoal.history)) activeGoal.history = [];
      activeGoal.history.unshift({ date: getTodayDate(), amount: `${addVal} ${activeGoal.unit || "€"}` });

      localStorage.setItem("mosarGoalHistory", JSON.stringify(activeGoal));
      renderUniversalGoalUI();
      if (typeof updateStartDashboard === "function") updateStartDashboard();
      if (typeof renderGoalExtension === "function") renderGoalExtension();
    });
  }

  if (btnSaveGoal) {
    btnSaveGoal.addEventListener("click", () => {
      if (!activeGoal) activeGoal = {};
      activeGoal.history = [];
      activeGoal.catKey = selectedCatKey;
      activeGoal.unit = (goalUnitInput?.value.trim()) || "€";
      activeGoal.title = goalTitleInput?.value.trim() || "Mein Ziel";
      activeGoal.current = parseFloat(goalCurrentInput?.value) || 0;
      activeGoal.target = parseFloat(goalTargetInput?.value) || 100;
      activeGoal.interval = goalIntervalSelect?.value || "monthly";
      activeGoal.duration = parseFloat(goalDurationInput?.value) || 1;
      localStorage.setItem("mosarGoalHistory", JSON.stringify(activeGoal));

      renderUniversalGoalUI();
      if (typeof updateStartDashboard === "function") updateStartDashboard();
      if (goalFormCard && activeGoal.title) goalFormCard.classList.add("hidden");
    });
  }

  // Initialisierung beim Laden
  applyCategoryToForm(selectedCatKey);
  if (activeGoal && activeGoal.target > 0) {
    renderUniversalGoalUI();
    if (goalFormCard) goalFormCard.classList.add("hidden");
  }




    //========================================================================================================================  
    // 2a. Beggint Einstelungen: Modus-Wechsel & Login 
   //=========================================================================================================================
     // =========================================================
// MODERNE EINSTELLUNGEN & BOTTOM SHEETS LOGIK
// =========================================================
  const backdrop = document.getElementById("sheet-backdrop");
  const sheets = document.querySelectorAll(".bottom-sheet");
  // Sheet öffnen
  function openSheet(sheetId) {
    sheets.forEach(s => s.classList.remove("active"));
    const target = document.getElementById(sheetId);
    if (target) {
      target.classList.add("active");
      if (backdrop) backdrop.classList.add("active");
    }
  }

  // Alle Sheets schließen
  function closeAllSheets() {
    sheets.forEach(s => s.classList.remove("active"));
    if (backdrop) backdrop.classList.remove("active");
  }

  // Klick auf Profil-Karte öffnet Profil-Sheet
  const profileCard = document.getElementById("open-profile-sheet");
  if (profileCard) {
    profileCard.addEventListener("click", () => openSheet("sheet-profile"));
  }

  // Klick auf Menü-Zeilen mit data-sheet öffnet jeweiliges Untermenü
  document.querySelectorAll("[data-sheet]").forEach(item => {
    item.addEventListener("click", () => {
      openSheet(item.getAttribute("data-sheet"));
    });
  });

  // Klick auf dunklen Hintergrund schließt Sheet
  if (backdrop) {
    backdrop.addEventListener("click", closeAllSheets);
  }

  // Profilname speichern & anzeigen
  const nameInput = document.getElementById("solo-user-name");
  const nameDisplay = document.getElementById("display-profile-name");
  const savedName = localStorage.getItem("mosar_username");
  if (savedName && nameDisplay) {
    nameDisplay.textContent = savedName;
    if (nameInput) nameInput.value = savedName;
  }

  const saveSoloBtn = document.getElementById("btn-save-solo");
  if (saveSoloBtn) {
    saveSoloBtn.addEventListener("click", () => {
      const val = nameInput ? nameInput.value.trim() : "";
      if (val && nameDisplay) {
        localStorage.setItem("mosar_username", val);
        nameDisplay.textContent = val;
      }
      closeAllSheets();
    });
  }

  // Paar- / Familienmodus Umschalter
  const modeToggle = document.getElementById("toggle-family-mode");
  const modeStatusText = document.getElementById("mode-status-text");
  const profileBadge = document.getElementById("display-profile-badge");

  if (modeToggle) {
    modeToggle.addEventListener("change", (e) => {
      if (e.target.checked) {
        if (modeStatusText) modeStatusText.textContent = "Aktiv (Gemeinsam mit Familie)";
        if (profileBadge) profileBadge.textContent = "Modus: Paar / Familie";
      } else {
        if (modeStatusText) modeStatusText.textContent = "Aus (Nur für mich)";
        if (profileBadge) profileBadge.textContent = "Modus: Alleine nutzen";
      }
    });
  }
  

// ==========================================
// Partner-Login, Registrierung & Status
// ==========================================
const btnLogin = document.getElementById("btn-login");
const btnLogout = document.getElementById("btn-logout");
const authLoginBox = document.getElementById("auth-login-box");
const authStatusBox = document.getElementById("auth-status-box");
const loggedInEmail = document.getElementById("logged-in-email");

// 1. Login / Registrierung beim Klick auf den gelben Button
if (btnLogin) {
  btnLogin.addEventListener("click", async () => {
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    if (!email || !password) {
      alert("Bitte E-Mail und Passwort eingeben!");
      return;
    }
      try {
      // Versuch 1: Einloggen
      await firebase.auth().signInWithEmailAndPassword(email, password);
      localStorage.setItem("mosar_setup_done", "true");
    } catch (error) {
      // Alle möglichen Fehlercodes abdecken
      const isInvalidCreds = 
        error.code === "auth/user-not-found" ||
        error.code === "auth/invalid-credential" ||
        error.code === "auth/invalid-login-credentials" ||
        error.code === "auth/wrong-password" ||
        JSON.stringify(error).includes("INVALID_LOGIN_CREDENTIALS");

      if (isInvalidCreds) {
        try {
          // Versuch 2: Neues Konto erstellen
          await firebase.auth().createUserWithEmailAndPassword(email, password);
          localStorage.setItem("mosar_setup_done", "true");
        } catch (regError) {
          if (regError.code === "auth/email-already-in-use") {
            alert("Das Passwort für diese E-Mail-Adresse ist falsch.");
          } else if (regError.code === "auth/weak-password") {
            alert("Das Passwort muss mindestens 6 Zeichen lang sein.");
          } else {
            alert("Fehler bei Registrierung: " + regError.message);
          }
        }
      } else {
        alert("Login-Fehler: " + error.message);
      }
    }

   
  });
}
// Login vom Sperrbildschirm auslösen
const btnLockLogin = document.getElementById("btn-lock-login");
if (btnLockLogin) {
  btnLockLogin.addEventListener("click", () => {
    const lockEmail = document.getElementById("lock-email").value.trim();
    const lockPassword = document.getElementById("lock-password").value;
    document.getElementById("login-email").value = lockEmail;
    document.getElementById("login-password").value = lockPassword;
    if (btnLogin) btnLogin.click();
  });
}

// 2. Automatisch Ansicht umschalten & App sperren, wenn nicht eingeloggt
firebase.auth().onAuthStateChanged((user) => {
  const lockScreen = document.getElementById("auth-lock-screen");

  if (user) {
    if (lockScreen) lockScreen.style.display = "none";
    if (authLoginBox) authLoginBox.classList.add("hidden");
    if (authStatusBox) authStatusBox.classList.remove("hidden");
    if (loggedInEmail) loggedInEmail.textContent = user.email;
  } else {
    if (lockScreen) lockScreen.style.display = "flex";
    if (authLoginBox) authLoginBox.classList.remove("hidden");
    if (authStatusBox) authStatusBox.classList.add("hidden");
    if (loggedInEmail) loggedInEmail.textContent = "";
  }
});


// 3. Abmelden-Button in den Einstellungen
if (btnLogout) {
  btnLogout.addEventListener("click", async () => {
    localStorage.clear();
    await firebase.auth().signOut();
    location.reload();
    alert("Du wurdest abgemeldet.");
  });
}
// ==========================================
// 4. Familien-Code generieren & Partner verknüpfen
// ==========================================
const displayFamilyCode = document.getElementById("display-family-code");
const partnerCodeInput = document.getElementById("partner-code");
const btnConnectPartner = document.getElementById("btn-connect-partner");

// Hilfsfunktion: Erzeugt einen zufälligen Code wie "FAM-4829"
function generateFamilyCode() {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `FAM-${randomNum}`;
}

// Sobald ein Nutzer eingeloggt ist, seinen Code aus Firestore laden oder neu erstellen
firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) return;

  const userRef = db.collection("users").doc(user.uid);
  const docSnap = await userRef.get();

  if (docSnap.exists && docSnap.data().familyCode) {
    // Vorhandenen Code anzeigen
    const myCode = docSnap.data().familyCode;
    if (displayFamilyCode) displayFamilyCode.textContent = myCode;
    localStorage.setItem("mosar_family_id", docSnap.data().familyId || myCode);
  } else {
    // Neuen Code für diesen Nutzer erstellen und speichern
    const newCode = generateFamilyCode();
    await userRef.set({
      email: user.email,
      familyCode: newCode,
      familyId: newCode // Startet mit eigener Familien-ID
    }, { merge: true });

    if (displayFamilyCode) displayFamilyCode.textContent = newCode;
    localStorage.setItem("mosar_family_id", newCode);
  }
});

// Klick auf "Mit Partner verbinden"
if (btnConnectPartner) {
  btnConnectPartner.addEventListener("click", async () => {
    const user = firebase.auth().currentUser;
    if (!user) {
      alert("Bitte zuerst einloggen!");
      return;
    }

    const enteredCode = partnerCodeInput ? partnerCodeInput.value.trim().toUpperCase() : "";
    if (!enteredCode) {
      alert("Bitte den Code deines Partners eingeben (z. B. FAM-1234).");
      return;
    }

    try {
      // In Firestore nach einem Nutzer mit diesem Code suchen
      const querySnap = await db.collection("users")
        .where("familyCode", "==", enteredCode)
        .limit(1)
        .get();

      if (querySnap.empty) {
        alert("Kein Partner mit diesem Code gefunden. Bitte Schreibweise prüfen.");
        return;
      }

      const partnerDoc = querySnap.docs[0];
      if (partnerDoc.id === user.uid) {
        alert("Das ist dein eigener Code! Gib den Code deines Partners ein.");
        return;
      }

      // Gemeinsame Familien-ID vom Partner übernehmen
      const sharedFamilyId = partnerDoc.data().familyId || enteredCode;

      await db.collection("users").doc(user.uid).set({
        familyId: sharedFamilyId,
        connectedPartnerEmail: partnerDoc.data().email
      }, { merge: true });

      // UI & Speicher aktualisieren
      localStorage.setItem("mosar_family_id", sharedFamilyId);
      if (displayFamilyCode) displayFamilyCode.textContent = sharedFamilyId;
      
      alert(`Erfolgreich mit ${partnerDoc.data().email} verbunden!`);
      closeAllSheets();
    } catch (error) {
      alert("Fehler beim Verbinden: " + error.message);
    }
  });
}






   //=========================================================================================================================
  //==========================================================================================================================
  // 2b.Familienmitgliedr Dynamisch speichern
  //==========================================================================================================================
     const memberNameInput = document.getElementById("member-name");
     const memberRoleSelect = document.getElementById("member-role"); 
     const btnAddMember = document.getElementById("btn-add-member"); 
     const familyMemberList = document.getElementById("family-member-list");
     const eventMemberSelect = document.getElementById("cal-member");
     // Farben für die verschiedenen Rollen definieren
     const roleColors = {
        "Elternteil": ["#dafd59","#1bfde7", "#91f51f"], // Grün
        "Kind": ["#e21b89","#d608ff", "#0ffd86", "#f3be11"],       //Blau
        "Sonstige": ["#e2c853","#fd6e1b", "#b2d688"]   // Orange
     };

     // Array für die Mitglieder ( wird im localStorage gemerkt)
     let familyMembers = JSON.parse(localStorage.getItem("myFamilyMembers")) || [];

     if (btnAddMember && memberNameInput && memberRoleSelect) {
        btnAddMember.addEventListener("click",() => {
            const name = memberNameInput.value.trim();
            const role = memberRoleSelect.value;

            if (name === "") {
                alert("Bitte gib einen Namen ein!");
                return;
            }
            // Neues Mitglied-Opjekt erstellen
            const newMember = {
                id: "mem-" +Date.now(),
                name: name,
                role: role
            };
            familyMembers.push(newMember);
            localStorage.setItem("myFamilyMembers", JSON.stringify(familyMembers));

            // Listen und Kalender-Dropdown sofort aktualisieren
            renderFamilyMembers();
            updateCalendarDropdown();
            // Eingabefeld leeren
            memberNameInput.value = "";
        });
     }
     // Funktion: Zeigt die angelegten Mitglieder auf der Familie-Seite an
     function renderFamilyMembers() {
        if (!familyMemberList) return;
        familyMemberList.innerHTML ="";

        if (familyMembers.length === 0) {
            familyMemberList.innerHTML = `<p class="empty-text">Noch keine Mitglieder angelegt.</p>`;
            return;
        }
        const roleCounters = {};
        familyMembers.forEach(member => {
            const colorsForRole = roleColors[member.role] || ["#ccc"];
            const count = roleCounters[member.role] || 0;
            const color = colorsForRole[count % colorsForRole.length];
            roleCounters[member.role] = count + 1;

            const item = document.createElement("div");
            item.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:10px; margin-bottom:8px; background:#222; border-radius:5px; border-left:5px solid " + color;
           
            item.innerHTML = `
            <div>
                <strong>${member.name}</strong> <span style="font-size:12px; color:#aaa;">(${member.role})</span>
                </div>
                    <button onclick="deleteMember('${member.id}')" style="background:none; border:none; color:#ff5252; cursor:pointer;">
                    <span class="material-icons" style="font-size:20px;">delete</span>
                    </button>
                    `;
                    familyMemberList.appendChild(item);
              });
         }
       // Funktion: Löscht ein Mitglied
       window.deleteMember = function(id) {
        familyMembers = familyMembers.filter(m => m.id !== id);
        localStorage.setItem("myFamilyMembers", JSON.stringify(familyMembers));
        renderFamilyMembers();
        updateCalendarDropdown();
       };
//====================================================================================================================
// 3a. Kalender-Dropdown Aktualisieren
//======================================================================================================================
// Diese Funktion füllt mein Kalender- Auswahlfeld automatsch mit den echten Namen!
function updateCalendarDropdown() {
    if (!eventMemberSelect) return;
    // Dropdown zurücksetzten, aberdie erte standard-Option behalten
    eventMemberSelect.innerHTML = `<option value="allgemein">Alle / Allgemein </option>`;

    // Jedes angelegte Familienmitglied als Option hinzufügen 
    familyMembers.forEach(member => {
        const option = document.createElement("option");
        option.value = member.id; // Die einzigartige ID

        // Passendes Emoji je nach Rolle für die Optik
        let emoji = "⚪";
        if (member.role === "Elternteil") emoji = "🟢";
        if (member.role === "Kind") emoji = "🔵";
        if (member.role === "Sonstige") emoji = "🟠";

        option.textContent = `${member.name} ${emoji}`;
        eventMemberSelect.appendChild(option);
    });

}
//========================================================================================================================
// 3b. kalender-Logik mit Dynamischen Farben
//========================================================================================================================
const eventTitleInput = document.getElementById("cal-title");
const eventDateInput = document.getElementById("cal-date");
const eventMemberInput = document.getElementById("cal-member");
const eventList = document.getElementById("calendar-events-list");

let myEvents = JSON.parse(localStorage.getItem("myCalendarEvents")) || [];
const categoryColors = ["#4ade80", "#38bdf8","#f472b6", "#facc15", "#a78bfa", "#fb923c", "#2dd4ba"];
function getColorForCategory(name) {
    if (!name || name === "Allgemein") return "#4ade80";
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) -hash);
    }
    return categoryColors[Math.abs(hash) % categoryColors.length];
}
function sortEventsChronologically() {
    myEvents.sort((a, b) => {
        const dateA = a.rawDate ? new Date(a.rawDate).getTime() : 0;
        const dateB = b.rawDate ? new Date(b.rawDate).getTime() : 0;
        return dateA - dateB;

    });
}

if ( eventTitleInput && eventDateInput && eventMemberInput && eventList) {
    const btnAddEvent = document.getElementById("btn-add-event");
    if (btnAddEvent) {
        const newBtn = btnAddEvent.cloneNode(true);
        btnAddEvent.parentNode.replaceChild(newBtn, btnAddEvent);

        newBtn.addEventListener("click", () => {
            const title = eventTitleInput.value.trim();
            const date = eventDateInput.value;
            const memberText = eventMemberInput.value.trim() || "Allgemein";
            if (title === "" || date === "") {
                alert("Bitte fülle Titel und Datum aus !");
                return;
            }
            const newEvent = {
                id: Date.now(),
                title:title,
                memberName: memberText,
                rawDate: date,
                date: new Date(date).toLocaleDateString("de-DE", {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit",minute: "2-digit"
                })
            };

            myEvents.push(newEvent);
            localStorage.setItem("myCalendarEvents", JSON.stringify(myEvents));
            renderEvents();
            updateStartDashboard();
            sortEventsChronologically();

            eventTitleInput.value = "";
            eventDateInput.value = "";
            eventMemberInput.value = "";
                  const originalText = newBtn.textContent;
        newBtn.textContent = "✓ Termin gespeichert!";
        newBtn.style.background = "#16a34a";
        newBtn.style.color = "#fff";

        setTimeout(() => {
          newBtn.textContent = originalText;
          newBtn.style.background = "";
          newBtn.style.color = "";
        }, 1500);
        });
    }
}

function renderEvents() {
    if (!eventList) return;
    eventList.innerHTML = "";
    sortEventsChronologically();

    if (myEvents.length === 0) {
        eventList.innerHTML = `<p class="empty-text">Keine anstehenden Ereignisse.</p>`;
        return;
    }
    myEvents.forEach(ev => {
        const displayName = ev.memberName || "Allgemein";
        const cardColor = getColorForCategory(displayName);

        const eventCard = document.createElement("div");
        eventCard.className = "event-card";
        eventCard.style.cssText = `display: flex; justify-content:space-between; align-items:center; padding:12px; margin-botttom:10px; border-radius:8px; background:#222; color:#fff; border-left:6px solid ${cardColor};`;

        eventCard.innerHTML = `
        <div style="display:flex; flex-direction:column;">
        <strong>${ev.title}</strong>
        <span style="font-size:12px; color:#aaa;">${ev.date} | Für: ${displayName}</span>
        </div>
        <button onclick="deleteEvent(${ev.id})" style="background:none; border:none; color:#888; cursor:pointer;">
        <span class="material-icons" style="font-size:20px:">delete</span>
        </button>
        `;
    eventList.appendChild(eventCard);
    });
}

    window.deleteEvent = function(id) {
            myEvents = myEvents.filter(ev => ev.id !== id);
            localStorage.setItem("myCalendarEvents", JSON.stringify(myEvents));
            renderEvents();
            updateStartDashboard();
        };
    // Beim App-Start allea initial ausführen
   
    renderEvents();



//===========================================================================================================
//Wochen-Kochplan (MO - SO mit Mülleimer)
//===========================================================================================================
const mealPlanList = document.getElementById("meal-plan-list");
const btnClearMeals = document.getElementById("btn-clear-meals");

const weekDays = ["Mo","Di","Mi","Do","Fr","Sa","So"];
let weeklyMeals = JSON.parse(localStorage.getItem("myWeeklyMeals")) || {};

function renderMealPlan() {
    if (!mealPlanList) return;
    mealPlanList.innerHTML = "";

    weekDays.forEach(day => {
        const isWeekend = (day === "Sa" || day === "So");
        const savedMeal = weeklyMeals[day] || "";

        const row = document.createElement("div");
        row.className = "kochplan-row";

        row.innerHTML = `
          <span class="kochplan-day ${isWeekend ? "weekend" : ""}">${day}</span>
          <input type="text" id="kochplan-${day}" name="kochplan-${day}" class="kochplan-input" data-day="${day}" value="${savedMeal}" placeholder="Gericht eintippen..." aria-label="Gericht für ${day}">

          <button class="btn-save-meal" data-day="${day}" title="Gericht speichern">
            <i data-lucide="check"></i>
          </button>
          <button class="btn-clear-day" data-day="${day}" title="Eintrag löschen">
            <i data-lucide="trash-2"></i>
          </button>
        `;


        
        mealPlanList.appendChild(row);
        
    });
    
    // Lucid-Icons für Einkaufswagen und Mülleimer aktivieren
    if (window.lucide) {
        lucide.createIcons();
    }

    // Automatisches Speichern beim Eintippen
    document.querySelectorAll(".kochplan-input").forEach(input => {
        input.addEventListener("input", (e) => {
            const day = e.target.getAttribute("data-day");
            weeklyMeals[day] = e.target.value;
            localStorage.setItem("myWeeklyMeals", JSON.stringify(weeklyMeals));
            updateStartDashboard();

        });
    });

    // Klick auf Speichern-Button sichert das Gericht im Kochplan
    document.querySelectorAll(".btn-save-meal").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const button = e.currentTarget;
            const day = button.getAttribute("data-day");
            const input = document.querySelector(`.kochplan-input[data-day="${day}"]`);

            if (input) {
                weeklyMeals[day] = input.value.trim();
                localStorage.setItem("myWeeklyMeals", JSON.stringify(weeklyMeals));
                updateStartDashboard();

                // Kurzes grünes Feedback am Button
                button.style.color = "#22c55e";
                setTimeout(() => { button.style.color = "";}, 1000);
            }
        });
    }); 

    // Klick aauf Mülleimer löscht nur das Gericht für diesen Tag
    document.querySelectorAll(".btn-clear-day").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const day = e.currentTarget.getAttribute("data-day");
            delete weeklyMeals[day];
            localStorage.setItem("myWeeklyMeals", JSON.stringify(weeklyMeals));
            renderMealPlan();
            updateStartDashboard();
        });
    });
}

// Button zum Leeren der kompletten woche
if ( btnClearMeals) {
    btnClearMeals.addEventListener("click", () => {
        weeklyMeals = {};
        localStorage.setItem("myWeeklyMeals", JSON.stringify(weeklyMeals));
        renderMealPlan();
        updateStartDashboard();
    });
}// Kochplan beim Start anzeigen
renderMealPlan();
// Klick auf dem Kochplan-Vorschau auf der Starrseite
const dashKochplanCard = document.getElementById("dash-today-meal")?.closest(".card");
if (dashKochplanCard) {
    dashKochplanCard.addEventListener("click", () => {
        setTimeout(() => {
            document.getElementById("Wochen-Kochplan")?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }, 50);
    });
}

function updatePhoneTime() {
    const timeEl = document.getElementById("phone-time");
    if (timeEl) {
        const now = new Date();
        timeEl.textContent = now.toLocaleTimeString("de-DE", {
            hour: "2-digit",
            minute: "2-digit"
        });
    }
}
updatePhoneTime();
setInterval(updatePhoneTime, 1000);
function updateStartDashboard() {
       // 0. Primäres Ziel
    const dashGoalText = document.getElementById("dash-goal-text");
    const dashGoalBar = document.getElementById("dash-goal-progress");
    const savedGoal = JSON.parse(localStorage.getItem("mosarGoalHistory") || "null");

    if (dashGoalText) {
      if (savedGoal && savedGoal.title) {
        const cur = parseFloat(savedGoal.current) || 0;
        const tgt = parseFloat(savedGoal.target) || 1;
        const pct = Math.min(Math.round((cur / tgt) * 100), 100);
        const unit = savedGoal.unit || "€";
        dashGoalText.textContent = `${savedGoal.title} (${pct}% • ${cur}/${tgt} ${unit})`;
        if (dashGoalBar) dashGoalBar.style.width = `${pct}%`;
      } else {
        dashGoalText.textContent = "Kein Ziel aktiv";
        if (dashGoalBar) dashGoalBar.style.width = "0%";
      }
    }

    // 1. Heute auf dem Kochplan
    const dashMealEl = document.getElementById("dash-today-meal");
    const savedMeals = JSON.parse(localStorage.getItem("myWeeklyMeals")) || {};
    const dayMap = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    const todayShort = dayMap[new Date().getDay()];
    const todayMeal = savedMeals[todayShort];

    if (dashMealEl) {
        if (todayMeal && todayMeal.trim() !== "") {
            dashMealEl.textContent = todayMeal;
            dashMealEl.classList.remove("empty-text");

        } else {
            dashMealEl.textContent = "Noch kein Gericht für heute geplant.";
            dashMealEl.classList.add("empty-text");
        }
    }
    // 2. Nächste Termine 
    const dashCalEl = document.getElementById("dash-calendar-list");
    const savedEvents = JSON.parse(localStorage.getItem("myCalendarEvents")) || [];
          
    // Nach Datum & Uhrzeit sotriern
    savedEvents.sort((a, b) => {
        const dateA = a.rawDate ? new Date(a.rawDate).getTime() : 0;
        const dateB = b.rawDate ? new Date(b.rawDate).getTime() : 0;
        return dateA - dateB;
    });
    if (dashCalEl) {
        if (savedEvents.length > 0) {
            dashCalEl.innerHTML = savedEvents.slice(0, 3).map(ev => {
                const displayName = ev.memberName || "Allgemein";
                const color = typeof getColorForCategory === "function"
                ? getColorForCategory(displayName)
                : "#4ade80";
                const who = ev.memberName
                ? `<span style="color: ${color}; font-weight: 600;">(${ev.memberName})</span>`
                : "";

                return `<div style="border-left: 3px solid ${color}; padding-left: 8px; margin: 8px 0;">
                  <div style="font-size: 14px;"><strong>${ev.title}</strong>${who}</div>
                  <div style="font-size: 12px;" color: #aaa;">${ev.date || ""}</div>
                  </div>`;
            }).join("");
        } else {
            dashCalEl.innerHTML = `<p class="empty-text">Keine anstehenden Termine.</p>`;
        }
      }
         // 3. Farbiger Mini-Kalender
    const miniCalEl = document.getElementById("dash-mini-calendar");
    if (miniCalEl) {
      const refDate = (savedEvents && savedEvents.at(0)?.rawDate) ? new Date(savedEvents.at(0).rawDate) : new Date();
      const year = refDate.getFullYear();
      const month = refDate.getMonth();
      const monthNames = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

      const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      let html = `<div style="border-top: 1px solid rgba(255,255,255,0.08); padding-top: 12px;">`;
      html += `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:13px; font-weight:600; color:#e5e7eb;">`;
      html += `<span>${monthNames[month]} ${year}</span><span id="mini-cal-info" style="font-size:11px; color:#9ca3af;">Tag antippen für Details</span></div>`;
      html += `<div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:4px; text-align:center; font-size:11px;">`;

      ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].forEach(w => {
        html += `<div style="color:#6b7280; padding-bottom:2px;">${w}</div>`;
      });

      for (let i = 0; i < firstDay; i++) html += `<div></div>`;

      for (let d = 1; d <= daysInMonth; d++) {
        const dayEvents = savedEvents.filter(ev => {
          if (!ev.rawDate) return false;
          const dt = new Date(ev.rawDate);
          return dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === d;
        });

        const dateStr = `${String(d).padStart(2, "0")}.${String(month + 1).padStart(2, "0")}.${year}`;
        if (dayEvents.length > 0) {
          const ev = dayEvents.at(0);
          const member = ev.memberName || "Allgemein";
          const col = typeof getColorForCategory === "function" ? getColorForCategory(member) : "#4ade80";
          const infoText = dayEvents.map(e => `${dateStr}: ${e.title}${e.memberName ? " (" + e.memberName + ")" : ""}`).join(" • ");
          html += `<div onclick="document.getElementById('mini-cal-info').textContent='${infoText.replace(/'/g, "")}'" style="cursor:pointer; padding:5px 0; border-radius:6px; background:${col}28; border:1.5px solid ${col}; color:#fff; font-weight:700;">${d}</div>`;
        } else {
          html += `<div onclick="document.getElementById('mini-cal-info').textContent='${dateStr}: Kein Termin'" style="cursor:pointer; padding:5px 0; border-radius:6px; color:#9ca3af;">${d}</div>`;
        }
      }
      html += `</div></div>`;
      miniCalEl.innerHTML = html;
    }


   }
  updateStartDashboard();


  // Akku-Status auslesen und anzeigen
  async function updateBatteryStatus() {
    const batteryText = document.getElementById('phone-battery-text');
    const batteryIcon = document.getElementById('phone-battery');

    if ('getBattery' in navigator) {
      try {
        const battery = await navigator.getBattery();

        function refreshBatteryUI() {
          const level = Math.round(battery.level * 100);
          batteryText.textContent = `${level}%`;

          if (battery.charging) {
            batteryIcon.textContent = 'battery_charging_full';
          } else if (level <= 15) {
            batteryIcon.textContent = 'battery_alert';
          } else if (level <= 30) {
            batteryIcon.textContent = 'battery_2_bar';
          } else if (level <= 60) {
            batteryIcon.textContent = 'battery_4_bar';
          } else if (level <= 85) {
            batteryIcon.textContent = 'battery_6_bar';
          } else {
            batteryIcon.textContent = 'battery_full';
          }
        }

        refreshBatteryUI();
        battery.addEventListener('levelchange', refreshBatteryUI);
        battery.addEventListener('chargingchange', refreshBatteryUI);

      } catch (error) {
        console.error('Fehler beim Auslesen des Akkus:', error);
      }
    } else {
      batteryText.textContent = '100%';
      batteryIcon.textContent = 'battery_full';
    }
  }

  updateBatteryStatus();

  // ==========================================
// Pull-to-Refresh Logik
// ==========================================
const mainContent = document.querySelector('main');
const ptrIndicator = document.getElementById('ptr-indicator');
const ptrSpinner = document.querySelector('.ptr-spinner');

let startY = 0;
let currentY = 0;
let isPulling = false;
const pullThreshold = 80; // Ab wie viel Pixeln ausgelöst wird

// 1. Finger berührt den Bildschirm
mainContent.addEventListener('touchstart', (e) => {
  if (mainContent.scrollTop === 0) {
    startY = e.touches[0].clientY;
    isPulling = true;
    ptrIndicator.style.transition = 'none';
  }
}, { passive: true });

// 2. Finger zieht nach unten
mainContent.addEventListener('touchmove', (e) => {
  if (!isPulling) return;

  currentY = e.touches[0].clientY;
  const pullDistance = currentY - startY;

  if (pullDistance > 0) {
    const moveY = Math.min(pullDistance * 0.45, 130);
    ptrIndicator.style.top = `${moveY - 40}px`;
    ptrSpinner.style.transform = `rotate(${pullDistance * 2.5}deg)`;
  }
}, { passive: true });

// 3. Finger wird losgelassen
mainContent.addEventListener('touchend', () => {
  if (!isPulling) return;
  isPulling = false;

  const pullDistance = currentY - startY;
  ptrIndicator.style.transition = 'top 0.25s ease-out';

  if (pullDistance >= pullThreshold) {
    ptrIndicator.style.top = '95px'; // Position direkt unter deinem 80px-Header
    ptrIndicator.classList.add('loading');

    // Aktualisierung starten
    datenAktualisieren();
  } else {
    resetPullToRefresh();
  }

  startY = 0;
  currentY = 0;
});

function resetPullToRefresh() {
  ptrIndicator.style.top = '-50px';
  ptrIndicator.classList.remove('loading');
}

function datenAktualisieren() {
  if (typeof listenToActivities === "function") {
    updateDashboardHeader();
  }

  // 2 Beispiel: Nach 1,5 Sekunden beenden (oder Seite komplett neu laden)
  if (typeof listenToActivities === "function") {
    listenToActivities();
  }
  //3 Kurzes sanftes
  setTimeout(() => {
    resetPullToRefresh();
  }, 700);

}




});                      



    