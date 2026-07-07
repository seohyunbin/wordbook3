const STORAGE_KEY = "vocat.wordbooks.v4";

const POS_OPTIONS = [
  { value: "verb", label: "동사" },
  { value: "adjective", label: "형용사" },
  { value: "adverb", label: "부사" },
  { value: "noun", label: "명사" },
  { value: "preposition", label: "전치사" },
  { value: "conjunction", label: "접속사" },
  { value: "pronoun", label: "대명사" },
];

const homeView = document.getElementById("homeView");
const booksView = document.getElementById("booksView");
const addView = document.getElementById("addView");
const settingsView = document.getElementById("settingsView");
const detailView = document.getElementById("detailView");
const bookList = document.getElementById("bookList");
const booksEmptyState = document.getElementById("booksEmptyState");
const bookTemplate = document.getElementById("bookTemplate");
const wordTemplate = document.getElementById("wordTemplate");
const bookForm = document.getElementById("bookForm");
const bookKindInputs = document.querySelectorAll("input[name='bookKind']");
const bookNameInput = document.getElementById("bookNameInput");
const bookLanguageInput = document.getElementById("bookLanguageInput");
const detailTitle = document.getElementById("detailTitle");
const wordList = document.getElementById("wordList");
const wordEmptyState = document.getElementById("wordEmptyState");
const searchPanel = document.getElementById("searchPanel");
const searchToggleBtn = document.getElementById("searchToggleBtn");
const wordSearchInput = document.getElementById("wordSearchInput");
const addWordBtn = document.getElementById("addWordBtn");
const posFilterPanel = document.getElementById("posFilterPanel");
const posFilterSelect = document.getElementById("posFilterSelect");
const bookMenu = document.getElementById("bookMenu");
const wordMenu = document.getElementById("wordMenu");
const wordModal = document.getElementById("wordModal");
const wordModalTitle = document.getElementById("wordModalTitle");
const closeWordModalBtn = document.getElementById("closeWordModalBtn");
const wordForm = document.getElementById("wordForm");
const wordBookField = document.getElementById("wordBookField");
const wordBookInput = document.getElementById("wordBookInput");
const wordPosField = document.getElementById("wordPosField");
const wordPosInput = document.getElementById("wordPosInput");
const wordTermInput = document.getElementById("wordTermInput");
const wordMeaningInput = document.getElementById("wordMeaningInput");
const wordNoteInput = document.getElementById("wordNoteInput");

const viewMap = {
  home: homeView,
  books: booksView,
  add: addView,
  settings: settingsView,
  detail: detailView,
};

let books = loadBooks();
let activeBookId = null;
let editingBookId = null;
let editingWordId = null;
let wordModalMode = "add";
let menuTargetId = null;
let menuTargetButton = null;
let wordMenuTargetId = null;
let wordMenuTargetButton = null;
let searchOpen = false;
let searchQuery = "";
let posFilter = "all";

history.replaceState({ view: "home" }, "", location.pathname + location.search);

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeWord(word) {
  return {
    id: word?.id || uid(),
    term: String(word?.term || ""),
    meaning: String(word?.meaning || ""),
    note: String(word?.note || ""),
    partOfSpeech: String(word?.partOfSpeech || ""),
    createdAt: word?.createdAt || Date.now(),
    updatedAt: word?.updatedAt || Date.now(),
  };
}

function normalizeBook(book) {
  const words = Array.isArray(book?.words) ? book.words.map(normalizeWord) : [];
  return {
    id: book?.id || uid(),
    name: String(book?.name || ""),
    language: String(book?.language || ""),
    kind: book?.kind === "expression" ? "expression" : "word",
    words,
    createdAt: book?.createdAt || Date.now(),
    updatedAt: book?.updatedAt || Date.now(),
  };
}

function loadBooks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeBook) : [];
  } catch {
    return [];
  }
}

function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}

function setActiveView(viewName, options = {}) {
  for (const [name, node] of Object.entries(viewMap)) {
    node.classList.toggle("hidden", name !== viewName);
  }
  if (!options.keepSearch) {
    closeBookMenu();
    closeWordMenu();
    closeWordModal();
  }
  if (!options.skipHistory) {
    history.pushState({ view: viewName, bookId: options.bookId || null }, "", location.pathname + location.search);
  }
}

function openHome() {
  activeBookId = null;
  setActiveView("home");
}

function openBooks() {
  renderBooks();
  setActiveView("books");
}

function openAddBook() {
  editingBookId = null;
  bookForm.reset();
  bookForm.querySelector("button[type='submit']").textContent = "저장";
  setBookKind("word");
  setActiveView("add");
  bookNameInput.focus();
}

function openSettings() {
  setActiveView("settings");
}

function getBookById(id) {
  return books.find((book) => book.id === id) || null;
}

function getCurrentBook() {
  return getBookById(activeBookId);
}

function getWordLocation(wordId) {
  for (const book of books) {
    const word = book.words.find((item) => item.id === wordId);
    if (word) return { book, word };
  }
  return { book: null, word: null };
}

function setDetailToolbar(book) {
  const isWordBook = (book?.kind || "word") === "word";
  posFilterPanel.classList.toggle("hidden", !isWordBook);
  addWordBtn.disabled = !book;
  searchToggleBtn.disabled = !book;
  if (!isWordBook) {
    posFilter = "all";
    posFilterSelect.value = "all";
  }
}

function openBookDetail(id) {
  const book = getBookById(id);
  if (!book) return;

  activeBookId = id;
  detailTitle.textContent = book.name;
  searchQuery = "";
  searchOpen = false;
  posFilter = "all";
  wordSearchInput.value = "";
  posFilterSelect.value = "all";
  searchPanel.classList.add("hidden");
  setDetailToolbar(book);
  renderWords();
  setActiveView("detail", { bookId: id });
}

function filteredWords(book) {
  const query = normalizeText(searchQuery);
  const source = Array.isArray(book.words) ? book.words : [];
  return source
    .filter((word) => {
      if (book.kind === "word" && posFilter !== "all" && word.partOfSpeech !== posFilter) {
        return false;
      }
      if (!query) return true;
      return [word.term, word.meaning, word.note].some((field) => normalizeText(field).includes(query));
    })
    .slice()
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function renderBooks() {
  bookList.innerHTML = "";

  if (books.length === 0) {
    booksEmptyState.classList.remove("hidden");
    return;
  }

  booksEmptyState.classList.add("hidden");

  for (const book of books) {
    const item = bookTemplate.content.firstElementChild.cloneNode(true);
    item.dataset.id = book.id;
    item.classList.toggle("is-expression-kind", (book.kind || "word") === "expression");
    item.querySelector(".book-name").textContent = book.name;
    item.querySelector(".book-language").textContent = book.language;
    item.querySelector(".book-count").textContent = `${book.words.length}개`;

    item.querySelector(".book-main").addEventListener("click", () => openBookDetail(book.id));
    item.querySelector(".more-button").addEventListener("click", (event) => {
      event.stopPropagation();
      toggleBookMenu(book.id, event.currentTarget);
    });

    bookList.appendChild(item);
  }
}

function renderWords() {
  wordList.innerHTML = "";
  const book = getCurrentBook();
  if (!book) {
    wordEmptyState.textContent = "단어장을 찾을 수 없어요";
    wordEmptyState.classList.remove("hidden");
    return;
  }

  const visibleWords = filteredWords(book);
  if (book.words.length === 0) {
    wordEmptyState.textContent = "아직 단어가 없어요";
    wordEmptyState.classList.remove("hidden");
    return;
  }

  if (visibleWords.length === 0) {
    wordEmptyState.textContent = "검색 결과가 없어요";
    wordEmptyState.classList.remove("hidden");
    return;
  }

  wordEmptyState.classList.add("hidden");

  for (const word of visibleWords) {
    const item = wordTemplate.content.firstElementChild.cloneNode(true);
    item.classList.toggle("is-word-kind", (book.kind || "word") === "word");
    item.classList.toggle("is-expression-kind", (book.kind || "word") === "expression");
    item.classList.toggle("has-note", Boolean(String(word.note || "").trim()));
    item.dataset.wordId = word.id;
    item.querySelector(".word-term").textContent = word.term;
    item.querySelector(".word-meaning").textContent = word.meaning;
    item.querySelector(".word-note").textContent = word.note;

    item.querySelector(".word-main").addEventListener("click", (event) => {
      event.stopPropagation();
      toggleWordMenu(word.id, event.currentTarget);
    });

    wordList.appendChild(item);
  }
}

function getSelectedBookKind() {
  return document.querySelector("input[name='bookKind']:checked")?.value || "word";
}

function setBookKind(kind) {
  bookKindInputs.forEach((input) => {
    input.checked = input.value === kind;
  });
}

function toggleBookMenu(bookId, button) {
  const isOpen = !bookMenu.classList.contains("hidden") && menuTargetId === bookId;
  if (isOpen) {
    closeBookMenu();
    return;
  }

  closeWordMenu();
  menuTargetId = bookId;
  menuTargetButton = button;
  bookMenu.classList.remove("hidden");

  requestAnimationFrame(() => {
    if (!menuTargetButton) return;
    const rect = menuTargetButton.getBoundingClientRect();
    const menuWidth = bookMenu.offsetWidth;
    const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
    const top = Math.min(window.innerHeight - 12, rect.bottom + 8);
    bookMenu.style.left = `${left}px`;
    bookMenu.style.top = `${top}px`;
  });
}

function closeBookMenu() {
  bookMenu.classList.add("hidden");
  menuTargetId = null;
  menuTargetButton = null;
}

function toggleWordMenu(wordId, button) {
  const isOpen = !wordMenu.classList.contains("hidden") && wordMenuTargetId === wordId;
  if (isOpen) {
    closeWordMenu();
    return;
  }

  closeBookMenu();
  wordMenuTargetId = wordId;
  wordMenuTargetButton = button;
  wordMenu.classList.remove("hidden");

  requestAnimationFrame(() => {
    if (!wordMenuTargetButton) return;
    const rect = wordMenuTargetButton.getBoundingClientRect();
    const menuWidth = wordMenu.offsetWidth;
    const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
    const top = Math.min(window.innerHeight - 12, rect.bottom + 8);
    wordMenu.style.left = `${left}px`;
    wordMenu.style.top = `${top}px`;
  });
}

function closeWordMenu() {
  wordMenu.classList.add("hidden");
  wordMenuTargetId = null;
  wordMenuTargetButton = null;
}

function renderWordBookOptions(selectedId = activeBookId) {
  const options = books
    .map((book) => `<option value="${book.id}">${escapeHtml(book.name)} · ${escapeHtml(book.language)}</option>`)
    .join("");

  if (!options) {
    wordBookInput.innerHTML = '<option value="">먼저 단어장을 만들어 주세요</option>';
    wordBookInput.disabled = true;
    return;
  }

  wordBookInput.disabled = false;
  wordBookInput.innerHTML = options;
  const fallbackId = selectedId && books.some((book) => book.id === selectedId) ? selectedId : books[0].id;
  wordBookInput.value = fallbackId;
}

function syncWordModalFields() {
  const targetBook = getBookById(wordBookInput.value);
  const isWordBook = (targetBook?.kind || "word") === "word";
  wordPosField.classList.toggle("hidden", !isWordBook);

  if (!isWordBook) {
    wordPosInput.value = "";
  }
}

function openWordModal(mode = "add", word = null, sourceBookId = activeBookId) {
  wordModalMode = mode;
  editingWordId = word?.id || null;
  wordModalTitle.textContent = mode === "edit" ? "단어 수정" : "단어 추가";
  wordForm.reset();
  renderWordBookOptions(sourceBookId);
  wordBookField.classList.toggle("hidden", mode !== "edit");
  wordBookInput.disabled = mode !== "edit";

  if (word) {
    wordTermInput.value = word.term || "";
    wordMeaningInput.value = word.meaning || "";
    wordNoteInput.value = word.note || "";
    wordPosInput.value = word.partOfSpeech || "";
  }

  if (mode !== "edit") {
    wordBookInput.value = sourceBookId || activeBookId || books[0]?.id || "";
  }

  syncWordModalFields();
  wordModal.classList.remove("hidden");
  wordModal.setAttribute("aria-hidden", "false");
  setTimeout(() => wordTermInput.focus(), 0);
}

function closeWordModal() {
  wordModal.classList.add("hidden");
  wordModal.setAttribute("aria-hidden", "true");
  editingWordId = null;
  wordModalMode = "add";
}

function createBook(name, language) {
  books.unshift({
    id: uid(),
    name,
    language,
    kind: getSelectedBookKind(),
    words: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  saveBooks();
}

function updateBook(id, nextName, nextLanguage) {
  books = books.map((book) =>
    book.id === id
      ? {
          ...book,
          name: nextName,
          language: nextLanguage,
          kind: getSelectedBookKind(),
          updatedAt: Date.now(),
        }
      : book,
  );
  saveBooks();
}

function removeBook(id) {
  const target = getBookById(id);
  if (!target) return;
  if (!confirm(`"${target.name}" 단어장을 삭제할까요?`)) return;
  books = books.filter((book) => book.id !== id);
  if (activeBookId === id) {
    activeBookId = null;
  }
  saveBooks();
  renderBooks();
  openBooks();
}

function saveWord() {
  const term = wordTermInput.value.trim();
  const meaning = wordMeaningInput.value.trim();
  const note = wordNoteInput.value.trim();
  const targetBookId = editingWordId ? wordBookInput.value || activeBookId : activeBookId;
  const targetBook = getBookById(targetBookId);

  if (!term || !meaning || !targetBook) return;

  const now = Date.now();
  const nextPartOfSpeech = targetBook.kind === "word" ? wordPosInput.value : "";

  if (editingWordId) {
    const { book: sourceBook, word: sourceWord } = getWordLocation(editingWordId);
    if (!sourceBook || !sourceWord) return;

    const updatedWord = {
      ...sourceWord,
      term,
      meaning,
      note,
      partOfSpeech: nextPartOfSpeech,
      updatedAt: now,
    };

    if (sourceBook.id === targetBook.id) {
      sourceBook.words = sourceBook.words.map((word) => (word.id === editingWordId ? updatedWord : word));
      sourceBook.updatedAt = now;
    } else {
      sourceBook.words = sourceBook.words.filter((word) => word.id !== editingWordId);
      sourceBook.updatedAt = now;
      targetBook.words.unshift(updatedWord);
      targetBook.updatedAt = now;
    }
  } else {
    targetBook.words.unshift({
      id: uid(),
      term,
      meaning,
      note,
      partOfSpeech: nextPartOfSpeech,
      createdAt: now,
      updatedAt: now,
    });
    targetBook.updatedAt = now;
  }

  saveBooks();
  renderBooks();

  if (activeBookId) {
    const currentBook = getCurrentBook();
    if (currentBook) {
      detailTitle.textContent = currentBook.name;
      setDetailToolbar(currentBook);
      renderWords();
    }
  }

  closeWordModal();
}

function openWordEditorFromMenu() {
  if (!wordMenuTargetId) return;
  const { book, word } = getWordLocation(wordMenuTargetId);
  if (!book || !word) return;
  activeBookId = book.id;
  detailTitle.textContent = book.name;
  setDetailToolbar(book);
  openWordModal("edit", word, book.id);
}

function removeWordFromMenu() {
  if (!wordMenuTargetId) return;
  const { book, word } = getWordLocation(wordMenuTargetId);
  if (!book || !word) return;
  if (!confirm(`"${word.term}" 단어를 삭제할까요?`)) return;

  book.words = book.words.filter((item) => item.id !== wordMenuTargetId);
  book.updatedAt = Date.now();
  saveBooks();
  renderBooks();

  if (activeBookId === book.id) {
    renderWords();
  }

  closeWordMenu();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

document.querySelectorAll("[data-open-view]").forEach((button) => {
  button.addEventListener("click", () => {
    const view = button.dataset.openView;
    if (view === "books") openBooks();
    if (view === "add") openAddBook();
    if (view === "settings") openSettings();
  });
});

window.addEventListener("popstate", (event) => {
  const state = event.state || { view: "home" };
  closeBookMenu();
  closeWordMenu();
  closeWordModal();

  if (state.view === "books") {
    activeBookId = null;
    renderBooks();
    setActiveView("books", { skipHistory: true });
    return;
  }

  if (state.view === "add") {
    activeBookId = null;
    setActiveView("add", { skipHistory: true });
    return;
  }

  if (state.view === "settings") {
    activeBookId = null;
    setActiveView("settings", { skipHistory: true });
    return;
  }

  if (state.view === "detail" && state.bookId) {
    activeBookId = state.bookId;
    const book = getCurrentBook();
    if (book) {
      detailTitle.textContent = book.name;
      searchQuery = "";
      searchOpen = false;
      posFilter = "all";
      wordSearchInput.value = "";
      posFilterSelect.value = "all";
      searchPanel.classList.add("hidden");
      setDetailToolbar(book);
      renderWords();
      setActiveView("detail", { skipHistory: true });
    } else {
      activeBookId = null;
      setActiveView("books", { skipHistory: true });
      renderBooks();
    }
    return;
  }

  activeBookId = null;
  setActiveView("home", { skipHistory: true });
});

document.querySelectorAll("[data-go-home]").forEach((button) => {
  button.addEventListener("click", openHome);
});

bookForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = bookNameInput.value.trim();
  const language = bookLanguageInput.value.trim();
  if (!name || !language) return;

  if (editingBookId) {
    updateBook(editingBookId, name, language);
    editingBookId = null;
  } else {
    createBook(name, language);
  }

  bookForm.reset();
  renderBooks();
  openBooks();
});

bookMenu.addEventListener("click", (event) => {
  const action = event.target?.dataset?.menuAction;
  if (!action || !menuTargetId) return;

  const targetBook = getBookById(menuTargetId);
  if (!targetBook) return;

  if (action === "edit") {
    editingBookId = targetBook.id;
    bookNameInput.value = targetBook.name;
    bookLanguageInput.value = targetBook.language;
    setBookKind(targetBook.kind || "word");
    bookForm.querySelector("button[type='submit']").textContent = "저장";
    closeBookMenu();
    setActiveView("add");
    return;
  }

  if (action === "delete") {
    closeBookMenu();
    removeBook(targetBook.id);
  }
});

wordMenu.addEventListener("click", (event) => {
  const action = event.target?.dataset?.wordAction;
  if (!action || !wordMenuTargetId) return;

  if (action === "edit") {
    openWordEditorFromMenu();
    return;
  }

  if (action === "delete") {
    removeWordFromMenu();
  }
});

searchToggleBtn.addEventListener("click", () => {
  const book = getCurrentBook();
  if (!book) return;

  searchOpen = !searchOpen;
  searchPanel.classList.toggle("hidden", !searchOpen);
  if (searchOpen) {
    wordSearchInput.focus();
  } else {
    searchQuery = "";
    wordSearchInput.value = "";
    renderWords();
  }
});

wordSearchInput.addEventListener("input", () => {
  searchQuery = wordSearchInput.value;
  renderWords();
});

posFilterSelect.addEventListener("change", () => {
  posFilter = posFilterSelect.value || "all";
  renderWords();
});

addWordBtn.addEventListener("click", () => {
  const book = getCurrentBook();
  if (!book) return;
  openWordModal("add", null, book.id);
});

closeWordModalBtn.addEventListener("click", closeWordModal);

wordBookInput.addEventListener("change", syncWordModalFields);

wordForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveWord();
});

wordModal.addEventListener("click", (event) => {
  if (event.target === wordModal) {
    closeWordModal();
  }
});

document.addEventListener("click", (event) => {
  if (!bookMenu.contains(event.target) && !event.target.closest(".more-button")) {
    closeBookMenu();
  }
  if (!wordMenu.contains(event.target) && !event.target.closest(".word-main")) {
    closeWordMenu();
  }
});

window.addEventListener("scroll", () => {
  closeBookMenu();
  closeWordMenu();
}, { passive: true });
window.addEventListener("resize", () => {
  closeBookMenu();
  closeWordMenu();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeBookMenu();
    closeWordMenu();
    closeWordModal();
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

renderBooks();
