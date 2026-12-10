const Usuario = require("./Usuario");
const Laboratorio = require("./Laboratorio");
const Equipamento = require("./Equipamento");
const DiasDispo = require("./DiasDispo");
const LabDiasDispo = require("./LabDiasDispo");
const EquipDiasDispo = require("./EquipDiasDispo");
const ReservaLaboratorio = require("./ReservaLaboratorio");
const ReservaEquipamento = require("./ReservaEquipamento");
const ReservaEquipamentoItem = require("./ReservaEquipamentoItem");
const Relatorio = require("./Relatorio");
/* ==========================================
   USUÁRIO
========================================== */

Usuario.hasMany(ReservaLaboratorio,{
    foreignKey:"IdUser"
});

ReservaLaboratorio.belongsTo(Usuario,{
    foreignKey:"IdUser"
});

Usuario.hasMany(ReservaEquipamento,{
    foreignKey:"IdUser"
});

ReservaEquipamento.belongsTo(Usuario,{
    foreignKey:"IdUser"
});

Usuario.hasMany(Relatorio, { foreignKey: "IdUser" });
Relatorio.belongsTo(Usuario, { foreignKey: "IdUser" });
ReservaLaboratorio.hasMany(Relatorio, { foreignKey: "IdReservaLab" });
Relatorio.belongsTo(ReservaLaboratorio, { foreignKey: "IdReservaLab" });
ReservaEquipamento.hasMany(Relatorio, { foreignKey: "IdReservaEquip" });
Relatorio.belongsTo(ReservaEquipamento, { foreignKey: "IdReservaEquip" });

/* ==========================================
   LABORATÓRIO
========================================== */

Laboratorio.hasMany(
    ReservaLaboratorio,
    {
        foreignKey:"IdLab"
    }
);

ReservaLaboratorio.belongsTo(
    Laboratorio,
    {
        foreignKey:"IdLab"
    }
);

/* ==========================================
   DIAS DISPONÍVEIS LABORATÓRIO
========================================== */

Laboratorio.belongsToMany(
    DiasDispo,
    {
        through:LabDiasDispo,
        foreignKey:"IdLab"
    }
);

DiasDispo.belongsToMany(
    Laboratorio,
    {
        through:LabDiasDispo,
        foreignKey:"IdDia"
    }
);

/* ==========================================
   DIAS DISPONÍVEIS EQUIPAMENTOS
========================================== */

Equipamento.belongsToMany(
    DiasDispo,
    {
        through:EquipDiasDispo,
        foreignKey:"IdEquip"
    }
);

DiasDispo.belongsToMany(
    Equipamento,
    {
        through:EquipDiasDispo,
        foreignKey:"IdDia"
    }
);

/* ==========================================
   RESERVA EQUIPAMENTO
========================================== */

ReservaEquipamento.belongsToMany(
    Equipamento,
    {
        through: ReservaEquipamentoItem,
        foreignKey: "IdReservaEquip",
        otherKey: "IdEquip"
    }
);

Equipamento.belongsToMany(
    ReservaEquipamento,
    {
        through: ReservaEquipamentoItem,
        foreignKey: "IdEquip",
        otherKey: "IdReservaEquip"
    }
);

module.exports={

    Usuario,

    Laboratorio,

    Equipamento,

    DiasDispo,

    LabDiasDispo,

    EquipDiasDispo,

    ReservaLaboratorio,

    ReservaEquipamento,

    Relatorio,

};
