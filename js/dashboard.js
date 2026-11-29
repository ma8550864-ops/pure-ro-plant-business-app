
(function () {
    function render() {
        const customers = window.PureROCustomers.getAll();
        const deliveries = window.PureRODeliveries.getAll();
        const payments = window.PureROPayments.getAll();

        const totalBottles = deliveries
            .reduce((sum, item) => sum + Number(item.bottles), 0);

        const totalBill = customers.reduce((sum, customer) => {
            return sum + deliveries
                .filter(d => d.customerId === customer.id)
                .reduce((s, d) => s + Number(d.amount), 0);
        }, 0) + customers.reduce((sum, c) => sum + Number(c.openingBalance || 0), 0);

        const totalReceived = payments.reduce((sum, p) => sum + Number(p.amount), 0);
        const pending = totalBill - totalReceived;

        document.getElementById("totalCustomers").textContent = customers.length;

        document.getElementById("todayBottles").textContent =
            deliveries.filter(d => d.date === window.PureROApp.today())
                .reduce((sum, d) => sum + Number(d.bottles), 0);

        document.getElementById("totalReceived").textContent =
            window.PureROApp.money(totalReceived);

        document.getElementById("totalPending").textContent =
            window.PureROApp.money(pending);

        const tbody = document.getElementById("dashboardDeliveries");
        const recent = [...deliveries].sort((a, b) =>
            b.date.localeCompare(a.date)
        ).slice(0, 8);

        tbody.innerHTML = recent.length ? recent.map(d => `
            <tr>
                <td>${d.customerName}</td>
                <td>${d.date}</td>
                <td>${d.bottles}</td>
                <td>${window.PureROApp.money(d.amount)}</td>
            </tr>
        `).join("") : `<tr><td colspan="4">No deliveries yet.</td></tr>`;
    }

    window.PureRODashboard = { render };
})();
