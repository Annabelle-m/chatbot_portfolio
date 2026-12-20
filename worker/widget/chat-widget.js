// Widget de chat d'Annabelle : construit la fenêtre, puis parle au Worker Cloudflare.
(function () {
  // ---------- Réglages ----------
  // En local (localhost) on parle au Worker lancé avec "npm run dev", sinon au Worker en ligne.
  var isLocal = ["localhost", "127.0.0.1"].indexOf(location.hostname) !== -1;
  var API_URL = isLocal
    ? "http://localhost:8787/chat"
    : "https://chatbot-portfolio.annabelle-megy.workers.dev/chat";
  // cv.pdf et maia.jpg sont cherchés à côté de ce fichier chat-widget.js, où qu'il soit hébergé
  var BASE = document.currentScript.src.replace(/[^\/]*$/, "");
  var CV_URL = BASE + "cv.pdf";
  var PHOTO_URL = BASE + "maia.jpg";
  var GITHUB_URL = "https://github.com/Annabelle-m";
  var EMAIL = "annabelle.megy@gmail.com";
  var MAX_LENGTH = 300; // même limite que dans le Worker

  // ---------- Icônes (SVG écrits par nous, donc sûrs à insérer) ----------
  var ICONS = {
    projects: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>',
    person: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    file: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    chat: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z"/></svg>',
    bubble: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12.5a7.5 7.5 0 0 1-10.9 6.7L4 20.5l1.3-4.3A7.5 7.5 0 1 1 20 12.5z"/><path d="M12 8.5v4M10 10.5h4" /></svg>',
    min: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrow: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };

  // ---------- Petit outil pour créer des éléments ----------
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text; // textContent : jamais interprété comme du HTML
    return node;
  }

  // Crée la pastille ronde avec la photo de Maia
  function photo(small) {
    var img = el("img", "amw-avatar" + (small ? " amw-small" : ""));
    img.src = PHOTO_URL;
    img.alt = "Maia";
    return img;
  }

  // ---------- Construction de la fenêtre ----------
  var root = el("div", "amw-root");

  var launcher = el("button", "amw-launcher");
  launcher.type = "button";
  launcher.appendChild(photo(false));
  var launcherText = el("span", "amw-launcher-text");
  launcherText.appendChild(el("span", "amw-launcher-name", "Maia"));
  launcherText.appendChild(el("span", "", "Assistante IA d'Annabelle"));
  launcher.appendChild(launcherText);
  launcher.setAttribute("aria-label", "Ouvrir Maia, l'assistante du portfolio");

  var win = el("section", "amw-window");
  win.hidden = true;
  win.setAttribute("role", "dialog");
  win.setAttribute("aria-label", "Maia, assistante IA du portfolio d'Annabelle Megy");

  // En-tête
  var header = el("header", "amw-header");
  header.appendChild(photo(false));
  var titleBox = el("div", "amw-title");
  titleBox.appendChild(el("div", "amw-name", "Maia"));
  titleBox.appendChild(el("div", "amw-sub", "Assistante IA d'Annabelle Megy"));
  header.appendChild(titleBox);
  var minBtn = el("button", "amw-iconbtn");
  minBtn.type = "button";
  minBtn.setAttribute("aria-label", "Réduire");
  minBtn.innerHTML = ICONS.min;
  var closeBtn = el("button", "amw-iconbtn");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Fermer");
  closeBtn.innerHTML = ICONS.close;
  header.appendChild(minBtn);
  header.appendChild(closeBtn);

  // Zone des messages
  var body = el("div", "amw-body");
  body.setAttribute("aria-live", "polite");

  // Pied : champ + statut
  var footer = el("div", "amw-footer");
  var form = el("form", "amw-form");
  var input = el("input", "amw-input");
  input.type = "text";
  input.placeholder = "Écrivez votre message...";
  input.maxLength = MAX_LENGTH;
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Votre message");
  var sendBtn = el("button", "amw-send");
  sendBtn.type = "submit";
  sendBtn.setAttribute("aria-label", "Envoyer");
  sendBtn.innerHTML = ICONS.arrow;
  form.appendChild(input);
  form.appendChild(sendBtn);
  var status = el("div", "amw-status");
  status.appendChild(el("span", "amw-dot"));
  status.appendChild(el("span", "", "En ligne"));
  footer.appendChild(form);
  var menuBtn = el("button", "amw-menu", "☰ Menu");
  menuBtn.type = "button";
  menuBtn.setAttribute("aria-label", "Revenir au menu des boutons");
  status.appendChild(menuBtn);
  footer.appendChild(status);

  win.appendChild(header);
  win.appendChild(body);
  win.appendChild(footer);
  root.appendChild(win);
  root.appendChild(launcher);
  document.body.appendChild(root);

  // ---------- Messages ----------
  function scrollDown() {
    body.scrollTop = body.scrollHeight;
  }

  function addMessage(text, who, isError) {
    var row = el("div", "amw-row " + (who === "user" ? "amw-user" : "amw-bot"));
    if (who !== "user") row.appendChild(photo(true));
    var bubble = el("div", "amw-bubble" + (isError ? " amw-error" : ""), text);
    row.appendChild(bubble);
    body.appendChild(row);
    scrollDown();
    return row;
  }

  function addTyping() {
    var row = el("div", "amw-row amw-bot");
    row.appendChild(photo(true));
    var bubble = el("div", "amw-bubble");
    var dots = el("div", "amw-typing");
    dots.innerHTML = "<span></span><span></span><span></span>";
    bubble.appendChild(dots);
    row.appendChild(bubble);
    body.appendChild(row);
    scrollDown();
    return row;
  }

  // Phrase de présentation, ajoutée uniquement à la toute première réponse de Maia
  var greeted = false;
  function intro() {
    if (greeted) return "";
    greeted = true;
    return "Bonjour, je suis Maia, l'assistante IA du portfolio d'Annabelle Megy.\n\n";
  }

  // Message de Maia avec le CV en pièce jointe
  function addCv() {
    var row = addMessage(intro() + "Voici le CV d'Annabelle, en pièce jointe :", "bot");
    var link = el("a", "amw-attach");
    link.href = CV_URL;
    link.download = "Annabelle_MEGY_CV.pdf";
    link.target = "_blank";
    link.rel = "noopener";
    link.innerHTML = ICONS.file;
    var info = el("span", "amw-attach-info");
    info.appendChild(el("span", "amw-attach-name", "CV Annabelle Megy.pdf"));
    info.appendChild(el("span", "amw-attach-meta", "PDF · Télécharger"));
    link.appendChild(info);
    row.querySelector(".amw-bubble").appendChild(link);
    scrollDown();
  }

  // Encadré doré mis en évidence sous les réponses sur le parcours
  function addAlternanceNote() {
    var row = el("div", "amw-row amw-bot");
    row.appendChild(photo(true));
    var note = el("div", "amw-note");
    note.appendChild(el("div", "amw-note-title", "Annabelle recherche une alternance"));
    note.appendChild(el("div", "", "Pour poursuivre ses études en M1/M2 Développeuse Full Stack IA Native, à partir d'octobre 2027 (24 mois), au rythme de 3 semaines en entreprise et 1 semaine à l'école."));
    var contact = el("a", "amw-note-link", "La contacter");
    contact.href = "mailto:" + EMAIL;
    note.appendChild(contact);
    row.appendChild(note);
    body.appendChild(row);
    scrollDown();
  }

  // Message d'accueil (texte du design)
  addMessage("Bonjour 👋\nJe suis Maia, l'assistante IA d'Annabelle. Je suis votre guide sur son portfolio.\n\nQue souhaitez-vous découvrir ?", "bot");

  // ---------- Boutons rapides ----------
  function addPill(quick, icon, label, onClick, href) {
    var pill = href ? el("a", "amw-pill") : el("button", "amw-pill");
    if (href) {
      pill.href = href;
      pill.target = "_blank";
      pill.rel = "noopener";
    } else {
      pill.type = "button";
      pill.addEventListener("click", onClick);
    }
    pill.innerHTML = icon;
    pill.appendChild(el("span", "", label));
    quick.appendChild(pill);
  }

  // Construit un bloc de boutons tout neuf (on peut en afficher plusieurs fois)
  function buildQuick() {
    var quick = el("div", "amw-quick");
    addPill(quick, ICONS.projects, "Mes projets", null, GITHUB_URL);
    addPill(quick, ICONS.person, "Mon parcours", function () { ask("Quel est le parcours d'Annabelle ?"); });
    addPill(quick, ICONS.file, "Télécharger mon CV", function () { ask("Pouvez-vous m'envoyer le CV d'Annabelle ?"); });
    addPill(quick, ICONS.chat, "Poser une question", function () { input.focus(); });
    return quick;
  }
  body.appendChild(buildQuick());

  // Retour au menu : on réaffiche les boutons à la suite de la conversation
  function showMenu() {
    if (busy) return;
    var old = body.querySelectorAll(".amw-quick");
    for (var i = 0; i < old.length; i++) old[i].remove(); // un seul bloc de boutons à la fois
    addMessage("Que souhaitez-vous découvrir ?", "bot");
    body.appendChild(buildQuick());
    scrollDown();
  }

  // ---------- Envoi d'une question au Worker ----------
  var busy = false;

  async function ask(question) {
    question = question.trim();
    if (!question || busy) return;

    // les boutons rapides disparaissent dès qu'on pose une question (le bouton « Menu » les ramène)
    var old = body.querySelectorAll(".amw-quick");
    for (var i = 0; i < old.length; i++) old[i].remove();
    addMessage(question, "user");

    // Si la question parle du CV, Maia joint directement le fichier (sans appeler le Worker)
    if (/\b(cv|curriculum)\b/i.test(question)) {
      addCv();
      return;
    }

    busy = true;
    sendBtn.disabled = true;
    var typing = addTyping();

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 30000);

    try {
      var res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question }),
        signal: controller.signal
      });
      typing.remove();
      if (res.ok) {
        var data = await res.json();
        addMessage(intro() + data.answer, "bot");
        if (/parcours/i.test(question)) addAlternanceNote();
      } else {
        // 429 (trop de demandes), 400 (question invalide)... le Worker renvoie un texte lisible
        var msg = (await res.text()).slice(0, 200);
        addMessage(msg || "Une erreur est survenue, veuillez réessayer.", "bot", true);
      }
    } catch (e) {
      typing.remove();
      addMessage("Impossible de joindre l'assistant pour le moment. Veuillez réessayer dans un instant.", "bot", true);
    } finally {
      clearTimeout(timer);
      busy = false;
      sendBtn.disabled = false;
      input.focus();
    }
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault(); // empêche le rechargement de la page
    var question = input.value;
    input.value = "";
    ask(question);
  });

  menuBtn.addEventListener("click", showMenu);

  // ---------- Cohabitation avec le portfolio ----------
  // Les touches tapées dans le chat ne doivent pas piloter le scooter ou la page
  ["keydown", "keyup", "keypress"].forEach(function (type) {
    root.addEventListener(type, function (event) { event.stopPropagation(); });
  });
  // Lenis (défilement doux du portfolio) ne doit pas bloquer le défilement des messages
  root.setAttribute("data-lenis-prevent", "");

  // ---------- Ouvrir / réduire / fermer ----------
  launcher.addEventListener("click", function () {
    win.hidden = !win.hidden;
    win.classList.remove("amw-min");
    if (!win.hidden) input.focus();
  });
  closeBtn.addEventListener("click", function () { win.hidden = true; });
  minBtn.addEventListener("click", function () { win.classList.toggle("amw-min"); });
})();
