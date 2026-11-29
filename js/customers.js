
(function () {
    const KEY = "pure_ro_customers";

    function getAll() {
        return JSON.parse(localStorage.getItem(KEY) || "[]");
    }

    function saveAll(items) {
        localStorage.setItem(KEY, JSON.stringify(items));
    }

    function get(id) {
        return getAll().find(customer => customer.id === id);
    }

    function escapeHTML(value = "") {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;",
            '"': "&quot;", "'": "&#39;"
        })[char]);
    }

    function render() {
        const list = document.getElementById("customerList");
        if (!list) return;

        const search = document.getElementById("customerSearch").value.toLowerCase();
        const type = document.getElementById("customerTypeFilter").value;

        const customers = getAll().filter(customer =>
            customer.name.toLowerCase().includes(search) &&
            (type === "all" || customer.billingType === type)
        );

        list.innerHTML = customers.length ? customers.map(customer => `
            <article class="customer-card" data-id="${customer.id}">
                <h3>${escapeHTML(customer.name)}</h3>
                <p>${escapeHTML(customer.phone || "No phone")}</p>
                <p>${escapeHTML(customer.address || "No address")}</p>
                <p>${customer.billingType.toUpperCase()} BILLING</p>
                <p>Rate: Rs. ${Number(customer.price).toFixed(2)}</p>
            </article>
        `).join("") : `<div class="empty-state">No customers found.</div>`;

        list.querySelectorAll(".customer-card").forEach(card => {
            card.addEventListener("click", () => {
                window.PureROApp.selectedCustomerId = card.dataset.id;
                window.PureROApp.refreshProfile();
                window.PureROApp.showPage("customerProfilePage");
            });
        });
    }

    function openForm(id = "") {
        const form = document.getElementById("customerForm");
        form.reset();

        document.getElementById("customerId").value = id;

        const customer = id ? get(id) : null;

        document.getElementById("customerFormHeading").textContent =
            customer ? "Edit Customer" : "Add Customer";

        if (customer) {
            document.getElementById("customerName").value = customer.name;
            document.getElementById("customerPhone").value = customer.phone || "";
            document.getElementById("customerAddress").value = customer.address || "";
            document.getElementById("billingType").value = customer.billingType;
            document.getElementById("bottlePrice").value = customer.price;
            document.getElementById("openingBalance").value = customer.openingBalance || 0;
        }

        window.PureROApp.showPage("customerFormPage");
    }

    function save(event) {
        event.preventDefault();

        const id = document.getElementById("customerId").value;
        const items = getAll();

        const customer = {
            id: id || crypto.randomUUID(),
            name: document.getElementById("customerName").value.trim(),
            phone: document.getElementById("customerPhone").value.trim(),
            address: document.getElementById("customerAddress").value.trim(),
            billingType: document.getElementById("billingType").value,
            price: Number(document.getElementById("bottlePrice").value),
            openingBalance: Number(document.getElementById("openingBalance").value || 0),
            createdAt: id ? (get(id)?.createdAt || new Date().toISOString()) : new Date().toISOString()
        };

        if (!customer.name || customer.price < 0 || customer.openingBalance < 0) {
            alert("Please enter valid customer details.");
            return;
        }

        const index = items.findIndex(item => item.id === id);

        if (index >= 0) items[index] = customer;
        else items.push(customer);

        saveAll(items);
        render();
        window.PureROApp.refreshAll();
        window.PureROApp.showPage("customersPage");
    }

    function remove(id) {
        const customer = get(id);
        if (!customer) return;

        if (!confirm(`Delete ${customer.name} and all their delivery/payment records?`)) return;

        saveAll(getAll().filter(item => item.id !== id));

        const deliveries = window.PureRODeliveries.getAll()
            .filter(item => item.customerId !== id);
        window.PureRODeliveries.saveAll(deliveries);

        const payments = window.PureROPayments.getAll()
            .filter(item => item.customerId !== id);
        window.PureROPayments.saveAll(payments);

        window.PureROApp.selectedCustomerId = null;
        window.PureROApp.refreshAll();
        window.PureROApp.showPage("customersPage");
    }

    function init() {
        document.getElementById("customerForm").addEventListener("submit", save);
        document.getElementById("addCustomerBtn").addEventListener("click", () => openForm());
        document.getElementById("customerSearch").addEventListener("input", render);
        document.getElementById("customerTypeFilter").addEventListener("change", render);

        document.getElementById("editCustomerBtn").addEventListener("click", () => {
            openForm(window.PureROApp.selectedCustomerId);
        });

        document.getElementById("deleteCustomerBtn").addEventListener("click", () => {
            remove(window.PureROApp.selectedCustomerId);
        });

        render();
    }

    window.PureROCustomers = { getAll, get, saveAll, render, openForm, init };
})();
