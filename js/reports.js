
(function () {
    function generate() {
        const type = document.getElementById("reportType").value;
        const date = document.getElementById("reportDate").value;
        const month = document.getElementById("reportMonth").value;

        const deliveries = window.PureRODeliveries.getAll().filter(d =>
            type === "daily" ? d.date === date : d.date.startsWith(month)
        );

        const payments = window.PureROPayments.getAll().filter(p =>
            type === "daily" ? p.date === date : p.date.startsWith(month)
        );

        const customers = window.PureROCustomers.getAll();

        const bottles = deliveries.reduce((sum, d) => sum + Number(d.bottles), 0);
        const sales = deliveries.reduce((sum, d) => sum + Number(d.amount), 0);
        const received = payments.reduce((sum, p) => sum + Number(p.amount), 0);

        document.getElementById("reportBottles").textContent = bottles;
        document.getElementById("reportSales").textContent = window.PureROApp.money(sales);
        document.getElementById("reportReceived").textContent = window.PureROApp.money(received);

        const rows = customers.map(customer => {
            const customerDeliveries = deliveries.filter(d => d.customerId === customer.id);
            const customerPayments = payments.filter(p => p.customerId === customer.id);

            return {
                name: customer.name,
                bottles: customerDeliveries.reduce((s, d) => s + Number(d.bottles), 0),
                bill: customerDeliveries.reduce((s, d) => s + Number(d.amount), 0),
                received: customerPayments.reduce((s, p) => s + Number(p.amount), 0)
            };
        }).filter(item => item.bottles || item.bill || item.received);

        document.getElementById("reportList").innerHTML = rows.length ?
            rows.map(row => `
                <tr>
                    <td>${row.name}</td>
                    <td>${row.bottles}</td>
                    <td>${window.PureROApp.money(row.bill)}</td>
                    <td>${window.PureROApp.money(row.received)}</td>
                </tr>
            `).join("") :
            `<tr><td colspan="4">No records for this period.</td></tr>`;
    }

    function init() {
        document.getElementById("reportDate").value = window.PureROApp.today();
        document.getElementById("reportMonth").value = window.PureROApp.currentMonth();
        document.getElementById("generateReportBtn").addEventListener("click", generate);

        document.getElementById("reportType").addEventListener("change", () => {
            const daily = document.getElementById("reportType").value === "daily";
            document.getElementById("reportDate").hidden = !daily;
            document.getElementById("reportMonth").hidden = daily;
        });

        document.getElementById("reportType").dispatchEvent(new Event("change"));
    }

    window.PureROReports = { generate, init };
})();
