
(function () {
    const KEY = "pure_ro_deliveries";

    function getAll() {
        return JSON.parse(localStorage.getItem(KEY) || "[]");
    }

    function saveAll(items) {
        localStorage.setItem(KEY, JSON.stringify(items));
    }

    function add(item) {
        const items = getAll();
        items.push(item);
        saveAll(items);
    }

    function fillCustomers() {
        const select = document.getElementById("deliveryCustomer");
        const customers = window.PureROCustomers.getAll();

        select.innerHTML = `<option value="">Select Customer</option>` +
            customers.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
    }

    function render() {
        const tbody = document.getElementById("deliveryList");
        if (!tbody) return;

        const month = document.getElementById("deliveryMonth").value;
        const search = document.getElementById("deliverySearch").value.toLowerCase();

        const rows = getAll().filter(item =>
            (!month || item.date.startsWith(month)) &&
            item.customerName.toLowerCase().includes(search)
        ).sort((a, b) => b.date.localeCompare(a.date));

        tbody.innerHTML = rows.length ? rows.map(item => `
            <tr>
                <td>${item.customerName}</td>
                <td>${item.date}</td>
                <td>${item.bottles}</td>
                <td>Rs. ${Number(item.rate).toFixed(2)}</td>
                <td>Rs. ${Number(item.amount).toFixed(2)}</td>
            </tr>
        `).join("") : `<tr><td colspan="5">No deliveries found.</td></tr>`;
    }

    function openForm(customerId = "") {
        document.getElementById("deliveryForm").reset();
        fillCustomers();

        document.getElementById("deliveryDate").value =
            window.PureROApp.today();

        if (customerId) {
            document.getElementById("deliveryCustomer").value = customerId;
        }

        updateRate();
        window.PureROApp.showPage("deliveryFormPage");
    }

    function updateRate() {
        const customer = window.PureROCustomers.get(
            document.getElementById("deliveryCustomer").value
        );

        document.getElementById("deliveryRate").value =
            customer ? customer.price : "";

        calculate();
    }

    function calculate() {
        const bottles = Number(document.getElementById("deliveryBottles").value || 0);
        const rate = Number(document.getElementById("deliveryRate").value || 0);

        document.getElementById("deliveryAmount").value = bottles * rate;
    }

    function save(event) {
        event.preventDefault();

        const customer = window.PureROCustomers.get(
            document.getElementById("deliveryCustomer").value
        );

        const bottles = Number(document.getElementById("deliveryBottles").value);
        const rate = Number(document.getElementById("deliveryRate").value);
        const date = document.getElementById("deliveryDate").value;

        if (!customer || !date || !Number.isInteger(bottles) || bottles <= 0 || rate < 0) {
            alert("Please enter valid delivery details.");
            return;
        }

        add({
            id: crypto.randomUUID(),
            customerId: customer.id,
            customerName: customer.name,
            date,
            bottles,
            rate,
            amount: bottles * rate
        });

        window.PureROApp.refreshAll();
        window.PureROApp.showPage(
            window.PureROApp.selectedCustomerId ? "customerProfilePage" : "deliveriesPage"
        );
    }

    function init() {
        document.getElementById("deliveryForm").addEventListener("submit", save);
        document.getElementById("addDeliveryBtn").addEventListener("click", () => openForm());
        document.getElementById("profileAddDelivery").addEventListener("click", () => {
            openForm(window.PureROApp.selectedCustomerId);
        });

        document.getElementById("deliveryCustomer").addEventListener("change", updateRate);
        document.getElementById("deliveryBottles").addEventListener("input", calculate);
        document.getElementById("deliveryRate").addEventListener("input", calculate);
        document.getElementById("deliveryMonth").addEventListener("change", render);
        document.getElementById("deliverySearch").addEventListener("input", render);

        document.getElementById("deliveryMonth").value =
            window.PureROApp.currentMonth();

        render();
    }

    window.PureRODeliveries = { getAll, saveAll, add, render, init };
})();
