const cds = require('@sap/cds');
const { message } = require('@sap/cds/lib/log/cds-error');
const { SELECT, UPDATE } = require('@sap/cds/lib/ql/cds-ql');

module.exports = async (srv) => {
    // Using CDS API      
    const ZAPI_SALES_ORDER_SRV = await cds.connect.to("ZAPI_SALES_ORDER_SRV");
    srv.on('READ', 'A_SalesOrder', async (req) => {
        const tx = ZAPI_SALES_ORDER_SRV.tx(req);
        const user = req.user.id;

        // 🔹 Object Page (key-based)
        if (req.params?.length) {
            const { SalesOrder } = req.params[0];

            const result = await tx.run(
                SELECT.columns(
                    'SalesOrder',
                    'SalesOrderType',
                    'SalesOrganization',
                    'DistributionChannel',
                    'OrganizationDivision',
                    'SalesGroup',
                    'SalesOffice',
                    'SalesDistrict',
                    'SalesDocApprovalStatus',
                    'CreatedByUser'
                )
                    .from('A_SalesOrder')
                    .where({
                        SalesOrder
                    })
            );

            if (!result.length) return null;

            const approval = await SELECT.one
                .from('SalesOrderApproval')
                .where({ salesOrderId: SalesOrder });

            result[0].to_localApprovalData = approval;
            return result[0];
        }

        // 🔹 List Report
        if (req.user.roles.SO_EMPLOYEE === 1) {
            return tx.run(
                SELECT.columns(
                    'SalesOrder',
                    'SalesOrderType',
                    'SalesOrganization',
                    'DistributionChannel',
                    'OrganizationDivision',
                    'SalesGroup',
                    'SalesOffice',
                    'SalesDistrict',
                    'SalesDocApprovalStatus',
                    'CreatedByUser'
                )
                    .from('A_SalesOrder')
                    .where({ CreatedByUser: user })
            );
        }

        if (req.user.roles.SO_MANAGER === 1) {
            return ZAPI_SALES_ORDER_SRV.run(req.query);
        }
    });

    srv.on('approveSalesOrder', async (req) => {
        // console.log(req.params);
        const user = req.user.id;
        const { SalesOrder } = req.params[0];
        const check = await SELECT.from('SalesOrderApproval').where({ salesOrderId: SalesOrder });
        // console.log(check)
        if (check[0].approvalStatus === 'Approved') {
            req.notify({ message: "Alread approved" })
            return
        }

        if (check[0].netValue <= 100000) {
            return req.error({ message: "Sales Order will be auto approved" });
        }

        const data = await UPDATE.entity('SalesOrderApproval').set({ approvalStatus: "Approved" }).where({ salesOrderId: SalesOrder });
        // const res = await ZAPI_SALES_ORDER_SRV.send({
        //     method: 'PATCH',
        //     path: '/A_SalesOrder',
        //     data: { SalesDocApprovalStatus: "C" },
        //     csrf: true,
        //     headers: {
        //         "X-Requested-With": "XMLHttpRequest",
        //         "if-match": "*",
        //         "x-csrf-token": "fetch"
        //     }
        // })
        // console.log(res);
        req.notify({ message: "Approved" })

    })

    srv.on('rejectSalesOrder', async (req) => {
        // console.log(req.params);
        const { SalesOrder } = req.params[0];
        console.log(data);
        const data = await UPDATE.entity('SalesOrderApproval').set({ approvalStatus: "Rejected" }).where({ salesOrderId: SalesOrder });
        req.notify({ message: "Rejected" })

    })

    srv.on('READ', 'Configuration', async (req) => {
        return ({
            isManager: req.user.roles.SO_MANAGER === 1
        })
    })


}