
(function () {
    const pages = [
        "dashboardPage",
        "customersPage",
        "customerFormPage",
        "customerProfilePage",
        "deliveriesPage",
        "deliveryFormPage",
        "paymentsPage",
        "paymentFormPage",
        "reportsPage",
        "billGeneratorPage"
    ];

    const headings = {
        dashboardPage: "Dashboard",
        customersPage: "Customers",
        customerFormPage: "Customer Form",
        customerProfilePage: "Customer Profile",
        deliveriesPage: "Deliveries",
        deliveryFormPage: "Add Delivery",
        paymentsPage: "Payments",
        paymentFormPage: "Receive Payment",
        reportsPage: "Reports",
        billGeneratorPage: "Bill Generator"
    };

    function today() {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function currentMonth() {
        return today().slice(0, 7);
    }

    function money(amount) {
        return "Rs. " + Number(amount || 0).toLocaleString("en-PK", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function showPage(id) {
        if (!pages.includes(id)) return;

        pages.forEach(pageId => {
            document.getElementById(pageId).classList.toggle("active", pageId === id);
        });

        document.querySelectorAll(".nav-link").forEach(button => {
            button.classList.toggle("active", button.dataset.page === id);
        });

        document.getElementById("pageHeading").textContent = headings[id];
        document.getElementById("sidebar").classList.remove("open");

        if (id === "customersPage") PureROCustomers.render();
        if (id === "deliveriesPage") PureRODeliveries.render();
        if (id === "paymentsPage") PureROPayments.render();
        if (id === "dashboardPage") PureRODashboard.render();
        if (id === "billGeneratorPage") PureROBillGenerator.fillCustomers();
    }

    function refreshProfile() {
        const id = app.selectedCustomerId;
        const customer = PureROCustomers.get(id);
        if (!customer) return;

        const deliveries = PureRODeliveries.getAll().filter(d => d.customerId === id);
        const payments = PureROPayments.getAll().filter(p => p.customerId === id);

        const totalBottles = deliveries.reduce((s, d) => s + Number(d.bottles), 0);
        const totalBill = deliveries.reduce((s, d) => s + Number(d.amount), 0);
        const totalReceived = payments.reduce((s, p) => s + Number(p.amount), 0);
        const pending = Number(customer.openingBalance || 0) + totalBill - totalReceived;

        document.getElementById("profileName").textContent = customer.name;
        document.getElementById("profilePhone").textContent = customer.phone || "No phone";
        document.getElementById("profileAddress").textContent = customer.address || "No address";
        document.getElementById("profileBillingType").textContent =
            customer.billingType.toUpperCase() + " BILLING";

        document.getElementById("profileTotalBottles").textContent = totalBottles;
        document.getElementById("profileTotalBill").textContent = money(totalBill);
        document.getElementById("profileReceived").textContent = money(totalReceived);
        document.getElementById("profilePending").textContent = money(pending);

        const month = document.getElementById("profileMonth").value || currentMonth();
        const previousDeliveries = deliveries.filter(d => d.date.slice(0, 7) < month);
        const previousPayments = payments.filter(p => p.date.slice(0, 7) < month);
        const monthDeliveries = deliveries.filter(d => d.date.startsWith(month));
        const monthPayments = payments.filter(p => p.date.startsWith(month));

        const opening = Number(customer.openingBalance || 0) +
            previousDeliveries.reduce((s, d) => s + Number(d.amount), 0) -
            previousPayments.reduce((s, p) => s + Number(p.amount), 0);

        const monthBottles = monthDeliveries.reduce((s, d) => s + Number(d.bottles), 0);
        const monthBill = monthDeliveries.reduce((s, d) => s + Number(d.amount), 0);
        const monthReceived = monthPayments.reduce((s, p) => s + Number(p.amount), 0);

        document.getElementById("monthOpening").textContent = money(opening);
        document.getElementById("monthBottles").textContent = monthBottles;
        document.getElementById("monthBill").textContent = money(monthBill);
        document.getElementById("monthClosing").textContent =
            money(opening + monthBill - monthReceived);

        document.getElementById("profileDeliveryHistory").innerHTML =
            monthDeliveries.sort((a, b) => b.date.localeCompare(a.date)).map(d => `
                <tr><td>${d.date}</td><td>${d.bottles}</td><td>${money(d.rate)}</td><td>${money(d.amount)}</td></tr>
            `).join("") || `<tr><td colspan="4">No deliveries this month.</td></tr>`;

        document.getElementById("profilePaymentHistory").innerHTML =
            monthPayments.sort((a, b) => b.date.localeCompare(a.date)).map(p => `
                <tr><td>${p.date}</td><td>${money(p.amount)}</td><td>${p.note || "-"}</td></tr>
            `).join("") || `<tr><td colspan="3">No payments this month.</td></tr>`;
    }

    function refreshAll() {
        PureROCustomers.render();
        PureRODeliveries.render();
        PureROPayments.render();
        PureRODashboard.render();
        PureROReports.generate();
        refreshProfile();
        PureROBillGenerator.fillCustomers();
    }

    const app = {
        selectedCustomerId: null,
        today,
        currentMonth,
        money,
        showPage,
        refreshProfile,
        refreshAll
    };

    window.PureROApp = app;

    function init() {
        document.querySelectorAll(".nav-link").forEach(button => {
            button.addEventListener("click", () => showPage(button.dataset.page));
        });

        document.querySelectorAll("[data-back]").forEach(button => {
            button.addEventListener("click", () => showPage(button.dataset.back));
        });

        document.getElementById("menuToggle").addEventListener("click", () => {
            document.getElementById("sidebar").classList.toggle("open");
        });

        document.getElementById("profileMonth").value = currentMonth();
        document.getElementById("profileMonth").addEventListener("change", refreshProfile);

        document.getElementById("currentDate").textContent =
            new Date().toLocaleDateString("en-PK", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });

        PureROCustomers.init();
        PureRODeliveries.init();
        PureROPayments.init();
        PureROReports.init();
        PureROBillGenerator.init();
        PureRODashboard.render();

        if ("serviceWorker" in navigator && location.protocol !== "file:") {
            navigator.serviceWorker.register("service-worker.js").catch(error => {
                console.error("Service Worker registration failed:", error);
            });
        }
    }

document.addEventListener("DOMContentLoaded", async () => {
    try {
        // Login complete hone ka wait
        await window.PureROAuth.ready;

        // Supabase se customers, deliveries aur payments load
        await window.PureROData.load();

        // Ab application start
        init();

        console.log("PURE RO PLANT connected to Supabase!");
    } catch (error) {
        console.error("Application startup error:", error);

        alert(
            "Supabase connection error: " + error.message +
            "\nPlease check your internet and Supabase settings."
        );
    }
});

 
})();
