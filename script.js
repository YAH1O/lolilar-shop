
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// 1. FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "SENING_API_KEY",
  authDomain: "SENING_PROJECT.firebaseapp.com",
  projectId: "SENING_PROJECT",
  storageBucket: "SENING_PROJECT.firebasestorage.app",
  messagingSenderId: "SENING_SENDER_ID",
  appId: "SENING_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let isAdmin = false;
let products = [];
let cart = JSON.parse(localStorage.getItem("upgradeCart") || "[]");

// 2. HTML ELEMENTS
const productGrid = document.getElementById("productGrid");
const adminPanel = document.getElementById("adminPanel");
const loginModal = document.getElementById("loginModal");
const cartModal = document.getElementById("cartModal");

// 3. XAVFSIZ MATN
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// 4. NARX FORMAT
function formatPrice(price) {
  return Number(price || 0).toLocaleString("uz-UZ");
}

// 5. MAHSULOTLARNI YUKLASH
onSnapshot(
  collection(db, "products"),
  snapshot => {
    products = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    renderProducts();
    renderAdminProducts();
  },
  error => {
    console.error(error);
    productGrid.innerHTML =
      "<p>Mahsulotlarni yuklashda xatolik. Firebase sozlamalarini tekshiring.</p>";
  }
);

// 6. MAHSULOTLARNI CHIQARISH
function renderProducts() {
  if (!products.length) {
    productGrid.innerHTML =
      '<p class="loading">Hozircha mahsulotlar mavjud emas.</p>';
    return;
  }

  productGrid.innerHTML = products.map(product => `
    <article class="product-card">
      <div class="product-image">
        <img
          src="${escapeHTML(product.image)}"
          alt="${escapeHTML(product.name)}"
          loading="lazy"
          onerror="this.src='https://placehold.co/400x300/191919/FFFFFF?text=UPGRADE'"
        >
      </div>

      <div class="product-info">
        <p class="product-category">
          ${escapeHTML(product.category)}
        </p>

        <h3>${escapeHTML(product.name)}</h3>

        <p class="product-description">
          ${escapeHTML(product.description || "")}
        </p>

        <p class="product-price">
          ${formatPrice(product.price)} so‘m
        </p>

        <button class="add-cart" data-add="${escapeHTML(product.id)}">
          SAVATCHAGA QO‘SHISH +
        </button>
      </div>
    </article>
  `).join("");
}

// 7. SAVATCHAGA QO‘SHISH
function saveCart() {
  localStorage.setItem("upgradeCart", JSON.stringify(cart));
  renderCart();
}

function addToCart(id) {
  const product = products.find(item => item.id === id);

  if (!product) return;

  const existing = cart.find(item => item.id === id);

  if (existing) {
    existing.quantity++;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      quantity: 1
    });
  }

  saveCart();
  alert("Mahsulot savatchaga qo‘shildi!");
}

// 8. SAVATCHANI KO‘RSATISH
function renderCart() {
  const count = cart.reduce(
    (sum, item) => sum + item.quantity, 0
  );

  document.getElementById("cartCount").textContent = count;

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  document.getElementById("cartTotal").textContent =
    formatPrice(total);

  const cartItems = document.getElementById("cartItems");

  if (!cart.length) {
    cartItems.innerHTML = "<p>Savatcha bo‘sh.</p>";
  } else {
    cartItems.innerHTML = cart.map(item => `
      <div class="cart-item">
        <span>
          ${escapeHTML(item.name)} × ${item.quantity}
        </span>

        <strong>${formatPrice(item.price * item.quantity)} so‘m</strong>

        <button data-remove="${escapeHTML(item.id)}">✕</button>
      </div>
    `).join("");
  }
}

// 9. SAVATCHA TUGMALARI
document.getElementById("cartButton").onclick = () => {
  cartModal.classList.add("active");
  renderCart();
};

document.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add]");
  const removeButton = event.target.closest("[data-remove]");

  if (addButton) {
    addToCart(addButton.dataset.add);
  }

  if (removeButton) {
    cart = cart.filter(item => item.id !== removeButton.dataset.remove);
    saveCart();
  }
});

// 10. ADMIN LOGIN OYNASI
document.getElementById("adminButton").onclick = () => {
  if (isAdmin) {
    adminPanel.classList.toggle("visible");
    adminPanel.scrollIntoView({ behavior: "smooth" });
  } else {
    loginModal.classList.add("active");
  }
};

// 11. LOGIN
document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  const message = document.getElementById("loginMessage");
  message.textContent = "Tekshirilmoqda...";

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const adminDoc = await getDoc(
      doc(db, "admins", result.user.uid)
    );

    if (!adminDoc.exists() || adminDoc.data().role !== "admin") {
      await signOut(auth);
      message.textContent = "Bu akkaunt admin emas!";
      return;
    }

    message.textContent = "Admin panelga xush kelibsiz!";
    loginModal.classList.remove("active");

  } catch (error) {
    console.error(error);
    message.textContent = "Email yoki parol noto‘g‘ri!";
  }
});

// 12. ADMIN HOLATINI TEKSHIRISH
onAuthStateChanged(auth, async user => {
  currentUser = user;
  isAdmin = false;

  adminPanel.classList.remove("visible");

  if (!user) return;

  try {
    const adminDoc = await getDoc(
      doc(db, "admins", user.uid)
    );

    if (adminDoc.exists() && adminDoc.data().role === "admin") {
      isAdmin = true;
    } else {
      await signOut(auth);
    }
  } catch (error) {
    console.error("Admin tekshirish xatosi:", error);
  }
});

// 13. ADMIN MAHSULOT QO‘SHISH
document.getElementById("productForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!isAdmin) {
    alert("Admin ruxsati kerak!");
    return;
  }

  const product = {
    name: document.getElementById("productName").value.trim(),
    price: Number(document.getElementById("productPrice").value),
    image: document.getElementById("productImage").value.trim(),
    category: document.getElementById("productCategory").value.trim(),
    description: document.getElementById("productDescription").value.trim(),
    createdAt: serverTimestamp()
  };

  if (
    !product.name ||
    !product.category ||
    !product.image ||
    !Number.isFinite(product.price) ||
    product.price <= 0
  ) {
    alert("Ma'lumotlarni to‘g‘ri kiriting!");
    return;
  }

  try {
    await addDoc(collection(db, "products"), product);

    event.target.reset();
    alert("Mahsulot muvaffaqiyatli qo‘shildi!");

  } catch (error) {
    console.error(error);
    alert("Mahsulot qo‘shilmadi. Firebase Rulesni tekshiring.");
  }
});

// 14. ADMIN MAHSULOTLAR RO‘YXATI
function renderAdminProducts() {
  const container = document.getElementById("adminProducts");

  container.innerHTML = products.map(product => `
    <div class="admin-product">
      <div>
        <strong>${escapeHTML(product.name)}</strong>
        <p>${formatPrice(product.price)} so‘m</p>
      </div>

      <button class="delete-btn"
        data-delete="${escapeHTML(product.id)}">
        O‘CHIRISH
      </button>
    </div>
  `).join("");
}

// 15. MAHSULOTNI O‘CHIRISH
document.getElementById("adminProducts").addEventListener("click", async event => {
  const button = event.target.closest("[data-delete]");

  if (!button) return;

  if (!isAdmin) {
    alert("Ruxsat yo‘q!");
    return;
  }

  if (!confirm("Mahsulotni o‘chirmoqchimisiz?")) return;

  try {
    await deleteDoc(doc(db, "products", button.dataset.delete));
    alert("Mahsulot o‘chirildi!");
  } catch (error) {
    console.error(error);
    alert("O‘chirishda xatolik!");
  }
});

// 16. BUYURTMA BERISH
document.getElementById("orderForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!cart.length) {
    alert("Savatcha bo‘sh!");
    return;
  }

  const name = document.getElementById("customerName").value.trim();
  const phone = document.getElementById("customerPhone").value.trim();
  const address = document.getElementById("customerAddress").value.trim();

  if (!name || !phone || !address) return;

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  const order = {
    customerName: name,
    customerPhone: phone,
    customerAddress: address,
    items: cart.map(item => ({
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity
    })),
    total: total,
    status: "Yangi",
    createdAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "orders"), order);

    cart = [];
    saveCart();
    event.target.reset();
    cartModal.classList.remove("active");

    alert("Buyurtmangiz qabul qilindi!");

  } catch (error) {
    console.error(error);
    alert("Buyurtma yuborilmadi. Qayta urinib ko‘ring.");
  }
});

// 17. ADMIN TIZIMDAN CHIQISH
document.getElementById("logoutButton").onclick = async () => {
  await signOut(auth);
  adminPanel.classList.remove("visible");
  alert("Admin akkauntdan chiqildi!");
};

// 18. MODALLARNI YOPISH
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => {
    document.getElementById(button.dataset.close)
      .classList.remove("active");
  };
});

// BOSHLANG‘ICH HOLAT
renderCart();
