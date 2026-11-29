
(function () {
    const KEY = "pure_ro_payments";

    function getAll() {
        return JSON.parse(localStorage.getItem(KEY) || "[]");
    }

    function saveAll(items) {
        localStorage.setItem(KEY, JSON.stringify(items));
    }

    function render() {
        const tbody = document.getElementById("paymentList");
        if (!tbody) return;

        const payments = getAll().sort((a, b) => b.date.localeCompare(a.date));

        tbody.innerHTML = payments.length ? payments.map(payment => `
            <tr>
                <td>${payment.customerName}</td>
                <td>${payment.date}</td>
                <td>Rs. ${Number(payment.amount).toFixed(2)}</td>
                <td>${payment.note || "-"}</td>
            </tr>
        `).join("") : `<tr><td colspan="4">No payments found.</td></tr>`;
    }

    function fillCustomers() {
        const select = document.getElementById("paymentCustomer");
        select.innerHTML = `<option value="">Select Customer</option>` +
            window.PureROCustomers.getAll().map(c =>
                `<option value="${c.id}">${c.name}</option>`
            ).join("");
    }

    function openForm(customerId = "") {
        document.getElementById("paymentForm").reset();
        fillCustomers();

        document.getElementById("paymentDate").value =
            window.PureROApp.today();

        if (customerId) {
            document.getElementById("paymentCustomer").value = customerId;
        }

        window.PureROApp.showPage("paymentFormPage");
    }

    function save(event) {
        event.preventDefault();

        const customer = window.PureROCustomers.get(
            document.getElementById("paymentCustomer").value
        );

        const amount = Number(document.getElementById("paymentAmount").value);
        const date = document.getElementById("paymentDate").value;

        if (!customer || !date || !Number.isFinite(amount) || amount <= 0) {
            alert("Please enter valid payment details.");
            return;
        }

        const items = getAll();

        items.push({
            id: crypto.randomUUID(),
            customerId: customer.id,
            customerName: customer.name,
            date,
            amount,
            note: document.getElementById("paymentNote").value.trim()
        });

        saveAll(items);
        window.PureROApp.refreshAll();

        window.PureROApp.showPage(
            window.PureROApp.selectedCustomerId ? "customerProfilePage" : "paymentsPage"
        );
    }

    function init() {
        document.getElementById("paymentForm").addEventListener("submit", save);
        document.getElementById("addPaymentBtn").addEventListener("click", () => openForm());
        document.getElementById("profileAddPayment").addEventListener("click", () => {
            openForm(window.PureROApp.selectedCustomerId);
        });

        render();
    }

    window.PureROPayments = { getAll, saveAll, render, openForm, init };
})();
