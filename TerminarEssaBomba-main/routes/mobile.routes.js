const express = require("express");
const bcrypt = require("bcrypt");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const {
    Usuario,
    Laboratorio,
    Equipamento,
    DiasDispo,
    ReservaLaboratorio,
    ReservaEquipamento,
    Relatorio
} = require("../models");
const ReservaEquipamentoItem = require("../models/ReservaEquipamentoItem");
const { authenticateMobile, createToken } = require("../middlewares/mobileAuth");

const router = express.Router();
const diaSemana = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

function publicUser(user) {
    return {
        IdUser: user.IdUser,
        Login: user.Login,
        StatusADM: Boolean(user.StatusADM)
    };
}

function respondWithSession(res, user, status = 200) {
    return res.status(status).json({
        token: createToken(user),
        user: publicUser(user)
    });
}

function normalizeText(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
    const date = new Date(value + "T00:00:00.000Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validTime(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

function timeValue(value) {
    return String(value || "").slice(0, 5);
}

function validWindow(start, end) {
    return validTime(start) && validTime(end) && start < end;
}

async function findLinkedEquipmentReservation(labReservation, userId) {
    if (labReservation.IdReservaEquip) {
        return ReservaEquipamento.findOne({
            where: { IdReservaEquip: labReservation.IdReservaEquip, IdUser: userId }
        });
    }

    const candidates = await ReservaEquipamento.findAll({
        where: {
            IdUser: userId,
            DataReserva: labReservation.DataReserva,
            HoraEntrada: labReservation.HoraEntrada,
            HoraSaida: labReservation.HoraSaida
        }
    });
    return candidates.length === 1 ? candidates[0] : null;
}

async function findLinkedLaboratoryReservation(equipmentReservation, userId) {
    const linked = await ReservaLaboratorio.findOne({
        where: { IdReservaEquip: equipmentReservation.IdReservaEquip, IdUser: userId }
    });
    if (linked) return linked;

    const candidates = await ReservaLaboratorio.findAll({
        where: {
            IdUser: userId,
            DataReserva: equipmentReservation.DataReserva,
            HoraEntrada: equipmentReservation.HoraEntrada,
            HoraSaida: equipmentReservation.HoraSaida
        }
    });
    return candidates.length === 1 ? candidates[0] : null;
}

function asyncRoute(handler) {
    return (req, res, next) => Promise.resolve(handler(req, res, next)).catch((error) => {
        console.error("API mobile:", error);
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ erro: "Já existe um cadastro com esses dados." });
        }
        return res.status(500).json({ erro: "Erro interno ao processar a solicitação." });
    });
}

function requireAdmin(req, res, next) {
    if (!req.mobileUser?.StatusADM) {
        return res.status(403).json({ erro: "Acesso permitido somente para administradores." });
    }
    return next();
}

router.post("/auth/login", asyncRoute(async (req, res) => {
    const { Login, Senha } = req.body || {};
    if (!Login || !Senha) {
        return res.status(400).json({ erro: "Informe o login e a senha." });
    }

    const user = await Usuario.findOne({ where: { Login: String(Login).trim() } });
    const senhaCorreta = user && await bcrypt.compare(String(Senha), user.Senha);
    if (!senhaCorreta) {
        return res.status(401).json({ erro: "Login ou senha inválidos." });
    }

    return respondWithSession(res, user);
}));

router.post("/auth/register", asyncRoute(async (req, res) => {
    const { Login, Senha, ChaveADM } = req.body || {};
    const login = String(Login || "").trim();
    const senha = String(Senha || "");

    if (!login || !senha) {
        return res.status(400).json({ erro: "Informe o login e a senha." });
    }
    if (login.length > 30) {
        return res.status(400).json({ erro: "O login deve ter no máximo 30 caracteres." });
    }

    if (await Usuario.findOne({ where: { Login: login } })) {
        return res.status(409).json({ erro: "Este login já está cadastrado." });
    }

    const chaveConfigurada = process.env.CHAVE_ADMIN;
    const admin = Boolean(chaveConfigurada && ChaveADM && ChaveADM === chaveConfigurada);
    const user = await Usuario.create({
        Login: login,
        Senha: await bcrypt.hash(senha, 10),
        StatusADM: admin
    });

    return respondWithSession(res, user, 201);
}));

router.use(authenticateMobile);

router.post("/admin/laboratorios", requireAdmin, asyncRoute(async (req, res) => {
    const nome = String(req.body?.NomeLab || "").trim();
    const inicio = String(req.body?.HoraEntrada || "");
    const fim = String(req.body?.HoraSaida || "");
    const dias = Array.isArray(req.body?.Dias) ? [...new Set(req.body.Dias.map(String))] : [];
    const diasPermitidos = ["domingo", "segunda-feira", "terca-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sabado"];

    if (!nome || nome.length > 30 || !validWindow(inicio, fim) || !dias.length || dias.some((dia) => !diasPermitidos.includes(dia))) {
        return res.status(400).json({ erro: "Informe nome, horários válidos e pelo menos um dia de funcionamento." });
    }

    const laboratorio = await Laboratorio.create({ NomeLab: nome, HoraEntrada: inicio, HoraSaida: fim });
    const diasDisponiveis = await Promise.all(dias.map((Dia) => DiasDispo.findOrCreate({ where: { Dia }, defaults: { Dia } })));
    await laboratorio.setDiasDispos(diasDisponiveis.map(([dia]) => dia));
    return res.status(201).json(laboratorio);
}));

router.post("/admin/equipamentos", requireAdmin, asyncRoute(async (req, res) => {
    const nome = String(req.body?.NomeEquip || "").trim();
    const quantidade = Number(req.body?.Quantidade);
    if (!nome || nome.length > 30 || !Number.isInteger(quantidade) || quantidade < 0) {
        return res.status(400).json({ erro: "Informe o nome e uma quantidade inicial válida." });
    }

    const equipamento = await Equipamento.create({ NomeEquip: nome, Quantidade: quantidade });
    return res.status(201).json(equipamento);
}));

router.post("/admin/equipamentos/:id/estoque", requireAdmin, asyncRoute(async (req, res) => {
    const quantidade = Number(req.body?.Quantidade);
    if (!Number.isInteger(quantidade) || quantidade < 1) {
        return res.status(400).json({ erro: "Informe quantas unidades chegaram." });
    }

    const equipamento = await Equipamento.findByPk(req.params.id);
    if (!equipamento) return res.status(404).json({ erro: "Equipamento não encontrado." });

    equipamento.Quantidade = Number(equipamento.Quantidade || 0) + quantidade;
    await equipamento.save();
    return res.json(equipamento);
}));

router.get("/admin/relatorios", requireAdmin, asyncRoute(async (_req, res) => {
    const relatorios = await Relatorio.findAll({
        include: [
            { model: Usuario, attributes: ["IdUser", "Login"] },
            { model: ReservaLaboratorio, include: [{ model: Laboratorio, attributes: ["NomeLab"] }] },
            { model: ReservaEquipamento }
        ],
        order: [["DataGeracao", "DESC"]]
    });

    return res.json(relatorios);
}));

router.put("/admin/laboratorios/:id", requireAdmin, asyncRoute(async (req, res) => {
    const nome = String(req.body?.NomeLab || "").trim();
    const inicio = String(req.body?.HoraEntrada || "");
    const fim = String(req.body?.HoraSaida || "");
    const dias = Array.isArray(req.body?.Dias) ? [...new Set(req.body.Dias.map(String))] : [];
    const diasPermitidos = ["domingo", "segunda-feira", "terca-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sabado"];
    if (!nome || nome.length > 30 || !validWindow(inicio, fim) || !dias.length || dias.some((dia) => !diasPermitidos.includes(dia))) {
        return res.status(400).json({ erro: "Informe nome, horários válidos e pelo menos um dia de funcionamento." });
    }

    const laboratorio = await Laboratorio.findByPk(req.params.id);
    if (!laboratorio) return res.status(404).json({ erro: "Laboratório não encontrado." });
    await laboratorio.update({ NomeLab: nome, HoraEntrada: inicio, HoraSaida: fim });
    const diasDisponiveis = await Promise.all(dias.map((Dia) => DiasDispo.findOrCreate({ where: { Dia }, defaults: { Dia } })));
    await laboratorio.setDiasDispos(diasDisponiveis.map(([dia]) => dia));
    return res.json(laboratorio);
}));

router.delete("/admin/laboratorios/:id", requireAdmin, asyncRoute(async (req, res) => {
    const laboratorio = await Laboratorio.findByPk(req.params.id);
    if (!laboratorio) return res.status(404).json({ erro: "Laboratório não encontrado." });
    if (await ReservaLaboratorio.count({ where: { IdLab: laboratorio.IdLab } })) {
        return res.status(409).json({ erro: "Este laboratório tem reservas vinculadas e não pode ser excluído." });
    }

    await laboratorio.setDiasDispos([]);
    await laboratorio.destroy();
    return res.json({ mensagem: "Laboratório excluído." });
}));

router.put("/admin/equipamentos/:id", requireAdmin, asyncRoute(async (req, res) => {
    const nome = String(req.body?.NomeEquip || "").trim();
    const quantidade = Number(req.body?.Quantidade);
    if (!nome || nome.length > 30 || !Number.isInteger(quantidade) || quantidade < 0) {
        return res.status(400).json({ erro: "Informe um nome e uma quantidade válida." });
    }

    const equipamento = await Equipamento.findByPk(req.params.id);
    if (!equipamento) return res.status(404).json({ erro: "Equipamento não encontrado." });
    await equipamento.update({ NomeEquip: nome, Quantidade: quantidade });
    return res.json(equipamento);
}));

router.delete("/admin/equipamentos/:id", requireAdmin, asyncRoute(async (req, res) => {
    const equipamento = await Equipamento.findByPk(req.params.id);
    if (!equipamento) return res.status(404).json({ erro: "Equipamento não encontrado." });
    if (await ReservaEquipamentoItem.count({ where: { IdEquip: equipamento.IdEquip } })) {
        return res.status(409).json({ erro: "Este equipamento aparece em reservas e não pode ser excluído." });
    }

    await equipamento.setDiasDispos([]);
    await equipamento.destroy();
    return res.json({ mensagem: "Equipamento excluído." });
}));

router.get("/me", (req, res) => res.json({ user: publicUser(req.mobileUser) }));

router.get("/dashboard", asyncRoute(async (req, res) => {
    const [totalLaboratorios, totalEquipamentos, totalReservasLaboratorio, totalReservasEquipamento] = await Promise.all([
        Laboratorio.count(),
        Equipamento.count(),
        ReservaLaboratorio.count({ where: { IdUser: req.mobileUser.IdUser } }),
        ReservaEquipamento.count({ where: { IdUser: req.mobileUser.IdUser } })
    ]);

    return res.json({
        totalLaboratorios,
        totalEquipamentos,
        totalReservasLaboratorio,
        totalReservasEquipamento
    });
}));

router.get("/laboratorios", asyncRoute(async (_req, res) => {
    const laboratorios = await Laboratorio.findAll({
        include: [{ model: DiasDispo, through: { attributes: [] } }],
        order: [["NomeLab", "ASC"]]
    });
    return res.json(laboratorios);
}));

router.get("/equipamentos", asyncRoute(async (_req, res) => {
    const equipamentos = await Equipamento.findAll({
        include: [{ model: DiasDispo, through: { attributes: [] } }],
        order: [["NomeEquip", "ASC"]]
    });
    return res.json(equipamentos);
}));

router.get("/reservas", asyncRoute(async (req, res) => {
    const userId = req.mobileUser.IdUser;
    const [reservasLaboratorio, reservasEquipamento] = await Promise.all([
        ReservaLaboratorio.findAll({
            where: { IdUser: userId },
            include: [{ model: Laboratorio }],
            order: [["DataReserva", "DESC"], ["HoraEntrada", "DESC"]]
        }),
        ReservaEquipamento.findAll({
            where: { IdUser: userId },
            order: [["DataReserva", "DESC"], ["HoraEntrada", "DESC"]]
        })
    ]);

    const reservationIds = reservasEquipamento.map((item) => item.IdReservaEquip);
    const items = reservationIds.length
        ? await ReservaEquipamentoItem.findAll({ where: { IdReservaEquip: { [Op.in]: reservationIds } } })
        : [];
    const equipmentIds = [...new Set(items.map((item) => item.IdEquip))];
    const equipment = equipmentIds.length
        ? await Equipamento.findAll({ where: { IdEquip: { [Op.in]: equipmentIds } } })
        : [];
    const equipmentById = new Map(equipment.map((item) => [String(item.IdEquip), item.toJSON()]));

    const equipmentReservations = reservasEquipamento.map((reservation) => ({
        ...reservation.toJSON(),
        Equipamentos: items
            .filter((item) => String(item.IdReservaEquip) === String(reservation.IdReservaEquip))
            .map((item) => ({
                ...(equipmentById.get(String(item.IdEquip)) || { IdEquip: item.IdEquip }),
                Reserva_Equipamento: { Quantidade: item.Quantidade }
            }))
    }));

    const usedEquipmentReservations = new Set();
    const laboratoryReservations = [];
    for (const reservation of reservasLaboratorio) {
        let linked = reservation.IdReservaEquip
            ? equipmentReservations.find((item) => String(item.IdReservaEquip) === String(reservation.IdReservaEquip))
            : null;
        if (!linked) {
            const candidates = equipmentReservations.filter((item) =>
                !usedEquipmentReservations.has(String(item.IdReservaEquip)) &&
                String(item.DataReserva).slice(0, 10) === String(reservation.DataReserva).slice(0, 10) &&
                timeValue(item.HoraEntrada) === timeValue(reservation.HoraEntrada) &&
                timeValue(item.HoraSaida) === timeValue(reservation.HoraSaida)
            );
            if (candidates.length === 1) linked = candidates[0];
        }
        if (linked) usedEquipmentReservations.add(String(linked.IdReservaEquip));
        laboratoryReservations.push({
            ...reservation.toJSON(),
            IdReservaEquip: linked?.IdReservaEquip || null,
            Equipamentos: linked?.Equipamentos || []
        });
    }

    return res.json({
        reservasLaboratorio: laboratoryReservations,
        reservasEquipamento: equipmentReservations.filter((item) => !usedEquipmentReservations.has(String(item.IdReservaEquip)))
    });
}));

router.get("/reservas/laboratorios/horarios", asyncRoute(async (req, res) => {
    const idLab = Number(req.query.IdLab);
    const data = req.query.data;
    if (!idLab || !validDate(data)) {
        return res.status(400).json({ erro: "Informe um laboratório e uma data válida." });
    }

    const laboratorio = await Laboratorio.findByPk(idLab, {
        include: [{ model: DiasDispo, through: { attributes: [] } }]
    });
    if (!laboratorio) {
        return res.status(404).json({ erro: "Laboratório não encontrado." });
    }

    const reservas = await ReservaLaboratorio.findAll({
        where: { IdLab: idLab, DataReserva: data },
        order: [["HoraEntrada", "ASC"]]
    });
    return res.json({
        laboratorio: laboratorio.NomeLab,
        funcionamento: {
            inicio: timeValue(laboratorio.HoraEntrada),
            fim: timeValue(laboratorio.HoraSaida)
        },
        DiasDispos: laboratorio.DiasDispos || [],
        ocupados: reservas.map((reserva) => ({
            inicio: timeValue(reserva.HoraEntrada),
            fim: timeValue(reserva.HoraSaida)
        }))
    });
}));

router.post("/reservas/completas", asyncRoute(async (req, res) => {
    const {
        IdLab,
        DataReserva,
        HoraEntrada,
        HoraSaida,
        QuantidadePessoas,
        equipamentos = []
    } = req.body || {};
    const idLab = Number(IdLab);
    const pessoas = Number(QuantidadePessoas);

    if (!idLab || !validDate(DataReserva) || !validWindow(HoraEntrada, HoraSaida) || !Number.isInteger(pessoas) || pessoas < 1) {
        return res.status(400).json({ erro: "Preencha laboratório, data, horários e quantidade de pessoas corretamente." });
    }

    const now = new Date();
    const todayString = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    if (DataReserva < todayString) {
        return res.status(400).json({ erro: "Não é possível reservar datas passadas." });
    }

    if (!Array.isArray(equipamentos)) {
        return res.status(400).json({ erro: "A lista de equipamentos é inválida." });
    }

    const quantitiesByEquipment = new Map();
    for (const item of equipamentos) {
        const quantity = Number(item?.Quantidade);
        if (!Number.isInteger(quantity) || quantity < 0) {
            return res.status(400).json({ erro: "Informe quantidades inteiras iguais ou maiores que zero." });
        }
        if (quantity === 0) continue;
        const idEquip = Number(item?.IdEquip);
        if (!Number.isInteger(idEquip) || idEquip < 1) {
            return res.status(400).json({ erro: "Um equipamento selecionado é inválido." });
        }
        quantitiesByEquipment.set(idEquip, (quantitiesByEquipment.get(idEquip) || 0) + quantity);
    }

    const laboratorio = await Laboratorio.findByPk(idLab, {
        include: [{ model: DiasDispo, through: { attributes: [] } }]
    });
    if (!laboratorio) {
        return res.status(404).json({ erro: "Laboratório não encontrado." });
    }
    if (HoraEntrada < timeValue(laboratorio.HoraEntrada) || HoraSaida > timeValue(laboratorio.HoraSaida)) {
        return res.status(400).json({ erro: "O horário está fora do funcionamento do laboratório." });
    }

    const labDays = laboratorio.DiasDispos || [];
    if (labDays.length) {
        const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
        if (!labDays.some((item) => normalizeText(item.Dia).startsWith(weekday))) {
            return res.status(400).json({ erro: "O laboratório não está disponível neste dia da semana." });
        }
    }

    const labConflict = await ReservaLaboratorio.findOne({
        where: {
            IdLab: idLab,
            DataReserva,
            HoraEntrada: { [Op.lt]: HoraSaida },
            HoraSaida: { [Op.gt]: HoraEntrada }
        }
    });
    if (labConflict) {
        return res.status(409).json({ erro: "Este horário já está reservado para o laboratório." });
    }

    const selectedEquipmentIds = [...quantitiesByEquipment.keys()];
    const selectedEquipment = selectedEquipmentIds.length
        ? await Equipamento.findAll({
            where: { IdEquip: { [Op.in]: selectedEquipmentIds } },
            include: [{ model: DiasDispo, through: { attributes: [] } }]
        })
        : [];
    if (selectedEquipment.length !== selectedEquipmentIds.length) {
        return res.status(404).json({ erro: "Um equipamento selecionado não foi encontrado." });
    }

    for (const item of selectedEquipment) {
        const requested = quantitiesByEquipment.get(Number(item.IdEquip));
        if (
            (item.HoraEntrada && HoraEntrada < timeValue(item.HoraEntrada)) ||
            (item.HoraSaida && HoraSaida > timeValue(item.HoraSaida))
        ) {
            return res.status(400).json({ erro: "O horário está fora da disponibilidade de " + item.NomeEquip + "." });
        }
        const equipmentDays = item.DiasDispos || [];
        if (equipmentDays.length) {
            const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
            if (!equipmentDays.some((day) => normalizeText(day.Dia).startsWith(weekday))) {
                return res.status(400).json({ erro: item.NomeEquip + " não está disponível neste dia da semana." });
            }
        }
        if (requested > Number(item.Quantidade || 0)) {
            return res.status(409).json({ erro: "A quantidade solicitada de " + item.NomeEquip + " excede o estoque total." });
        }
    }

    if (selectedEquipmentIds.length) {
        const reservationsForDate = await ReservaEquipamento.findAll({ where: { DataReserva } });
        const reservationIds = reservationsForDate.map((item) => item.IdReservaEquip);
        if (reservationIds.length) {
            const items = await ReservaEquipamentoItem.findAll({
                where: {
                    IdEquip: { [Op.in]: selectedEquipmentIds },
                    IdReservaEquip: { [Op.in]: reservationIds }
                }
            });
            const reservationsById = new Map(reservationsForDate.map((item) => [String(item.IdReservaEquip), item]));
            const bookedByEquipment = new Map();
            for (const item of items) {
                const reservation = reservationsById.get(String(item.IdReservaEquip));
                const overlaps = reservation && HoraEntrada < timeValue(reservation.HoraSaida) && HoraSaida > timeValue(reservation.HoraEntrada);
                if (overlaps) {
                    const idEquip = Number(item.IdEquip);
                    bookedByEquipment.set(idEquip, (bookedByEquipment.get(idEquip) || 0) + Number(item.Quantidade || 0));
                }
            }
            for (const item of selectedEquipment) {
                const idEquip = Number(item.IdEquip);
                const available = Math.max(Number(item.Quantidade || 0) - (bookedByEquipment.get(idEquip) || 0), 0);
                if (quantitiesByEquipment.get(idEquip) > available) {
                    return res.status(409).json({
                        erro: "Quantidade indisponível para " + item.NomeEquip + ".",
                        equipamento: item.NomeEquip,
                        quantidadeDisponivel: available
                    });
                }
            }
        }
    }

    const transaction = await sequelize.transaction();
    try {
        const reservaLaboratorio = await ReservaLaboratorio.create({
            IdUser: req.mobileUser.IdUser,
            IdLab: idLab,
            DataReserva,
            HoraEntrada,
            HoraSaida,
            QuantidadePessoas: pessoas
        }, { transaction });

        let reservaEquipamento = null;
        if (selectedEquipmentIds.length) {
            reservaEquipamento = await ReservaEquipamento.create({
                IdUser: req.mobileUser.IdUser,
                DataReserva,
                HoraEntrada,
                HoraSaida
            }, { transaction });
            await ReservaEquipamentoItem.bulkCreate(selectedEquipment.map((item) => ({
                IdReservaEquip: reservaEquipamento.IdReservaEquip,
                IdEquip: item.IdEquip,
                Quantidade: quantitiesByEquipment.get(Number(item.IdEquip))
            })), { transaction });
            await reservaLaboratorio.update({ IdReservaEquip: reservaEquipamento.IdReservaEquip }, { transaction });
        }

        await transaction.commit();
        return res.status(201).json({
            reservaLaboratorio,
            reservaEquipamento,
            equipamentos: selectedEquipment.map((item) => ({
                IdEquip: item.IdEquip,
                NomeEquip: item.NomeEquip,
                Quantidade: quantitiesByEquipment.get(Number(item.IdEquip))
            }))
        });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
    }
}));
router.post("/reservas/laboratorios", asyncRoute(async (req, res) => {
    const { IdLab, DataReserva, HoraEntrada, HoraSaida, QuantidadePessoas } = req.body || {};
    const idLab = Number(IdLab);
    const pessoas = Number(QuantidadePessoas);

    if (!idLab || !validDate(DataReserva) || !validWindow(HoraEntrada, HoraSaida) || !Number.isInteger(pessoas) || pessoas < 1) {
        return res.status(400).json({ erro: "Preencha laboratório, data, horários e quantidade de pessoas corretamente." });
    }

    const laboratorio = await Laboratorio.findByPk(idLab, {
        include: [{ model: DiasDispo, through: { attributes: [] } }]
    });
    if (!laboratorio) {
        return res.status(404).json({ erro: "Laboratório não encontrado." });
    }

    if (HoraEntrada < timeValue(laboratorio.HoraEntrada) || HoraSaida > timeValue(laboratorio.HoraSaida)) {
        return res.status(400).json({ erro: "O horário está fora do funcionamento do laboratório." });
    }

    const diasDisponiveis = laboratorio.DiasDispos || [];
    if (diasDisponiveis.length) {
        const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
        const diaPermitido = diasDisponiveis.some((item) => normalizeText(item.Dia).startsWith(weekday));
        if (!diaPermitido) {
            return res.status(400).json({ erro: "O laboratório não está disponível neste dia da semana." });
        }
    }

    const conflito = await ReservaLaboratorio.findOne({
        where: {
            IdLab: idLab,
            DataReserva,
            HoraEntrada: { [Op.lt]: HoraSaida },
            HoraSaida: { [Op.gt]: HoraEntrada }
        }
    });
    if (conflito) {
        return res.status(409).json({ erro: "Este horário já está reservado." });
    }

    const reserva = await ReservaLaboratorio.create({
        IdUser: req.mobileUser.IdUser,
        IdLab: idLab,
        DataReserva,
        HoraEntrada,
        HoraSaida,
        QuantidadePessoas: pessoas
    });
    return res.status(201).json(reserva);
}));

router.post("/reservas/equipamentos", asyncRoute(async (req, res) => {
    const { IdEquip, DataReserva, HoraEntrada, HoraSaida, Quantidade } = req.body || {};
    const idEquip = Number(IdEquip);
    const quantity = Number(Quantidade);

    if (!idEquip || !validDate(DataReserva) || !validWindow(HoraEntrada, HoraSaida) || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ erro: "Preencha equipamento, data, horários e quantidade corretamente." });
    }

    const equipment = await Equipamento.findByPk(idEquip, {
        include: [{ model: DiasDispo, through: { attributes: [] } }]
    });
    if (!equipment) {
        return res.status(404).json({ erro: "Equipamento não encontrado." });
    }
    if (
        (equipment.HoraEntrada && HoraEntrada < timeValue(equipment.HoraEntrada)) ||
        (equipment.HoraSaida && HoraSaida > timeValue(equipment.HoraSaida))
    ) {
        return res.status(400).json({ erro: "O horário está fora do período de disponibilidade do equipamento." });
    }

    const availableDays = equipment.DiasDispos || [];
    if (availableDays.length) {
        const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
        const dayAllowed = availableDays.some((item) => normalizeText(item.Dia).startsWith(weekday));
        if (!dayAllowed) {
            return res.status(400).json({ erro: "O equipamento não está disponível neste dia da semana." });
        }
    }

    const dayReservations = await ReservaEquipamento.findAll({ where: { DataReserva } });
    const reservationIds = dayReservations.map((item) => item.IdReservaEquip);
    const items = reservationIds.length
        ? await ReservaEquipamentoItem.findAll({
            where: {
                IdEquip: idEquip,
                IdReservaEquip: { [Op.in]: reservationIds }
            }
        })
        : [];
    const reservationsById = new Map(dayReservations.map((item) => [String(item.IdReservaEquip), item]));
    const alreadyReserved = items.reduce((total, item) => {
        const reservation = reservationsById.get(String(item.IdReservaEquip));
        if (!reservation) return total;
        const overlaps = HoraEntrada < timeValue(reservation.HoraSaida) && HoraSaida > timeValue(reservation.HoraEntrada);
        return total + (overlaps ? Number(item.Quantidade || 0) : 0);
    }, 0);
    const available = Math.max(Number(equipment.Quantidade || 0) - alreadyReserved, 0);

    if (quantity > available) {
        return res.status(409).json({ erro: "Quantidade indisponível para este horário.", quantidadeDisponivel: available });
    }

    const transaction = await sequelize.transaction();
    try {
        const reservation = await ReservaEquipamento.create({
            IdUser: req.mobileUser.IdUser,
            DataReserva,
            HoraEntrada,
            HoraSaida
        }, { transaction });
        await ReservaEquipamentoItem.create({
            IdReservaEquip: reservation.IdReservaEquip,
            IdEquip: idEquip,
            Quantidade: quantity
        }, { transaction });
        await transaction.commit();
        return res.status(201).json({ ...reservation.toJSON(), IdEquip: idEquip, Quantidade: quantity });
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}));

router.put("/reservas/laboratorios/:id", asyncRoute(async (req, res) => {
    const { DataReserva, HoraEntrada, HoraSaida, QuantidadePessoas, equipamentos = [] } = req.body || {};
    const pessoas = Number(QuantidadePessoas);
    if (!validDate(DataReserva) || !validWindow(HoraEntrada, HoraSaida) || !Number.isInteger(pessoas) || pessoas < 1 || !Array.isArray(equipamentos)) {
        return res.status(400).json({ erro: "Preencha data, horários, pessoas e equipamentos corretamente." });
    }
    const reservation = await ReservaLaboratorio.findOne({
        where: { IdReservaLab: req.params.id, IdUser: req.mobileUser.IdUser }
    });
    if (!reservation) return res.status(404).json({ erro: "Reserva não encontrada." });
    if (reservation.Concluida) return res.status(409).json({ erro: "Uma reserva concluída não pode ser editada." });
    const laboratory = await Laboratorio.findByPk(reservation.IdLab, { include: [{ model: DiasDispo, through: { attributes: [] } }] });
    if (!laboratory) return res.status(404).json({ erro: "Laboratório não encontrado." });
    if (HoraEntrada < timeValue(laboratory.HoraEntrada) || HoraSaida > timeValue(laboratory.HoraSaida)) {
        return res.status(400).json({ erro: "O horário está fora do funcionamento do laboratório." });
    }
    const days = laboratory.DiasDispos || [];
    if (days.length) {
        const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
        if (!days.some((item) => normalizeText(item.Dia).startsWith(weekday))) {
            return res.status(400).json({ erro: "O laboratório não está disponível neste dia da semana." });
        }
    }
    const conflict = await ReservaLaboratorio.findOne({ where: {
        IdLab: reservation.IdLab,
        DataReserva,
        IdReservaLab: { [Op.ne]: reservation.IdReservaLab },
        HoraEntrada: { [Op.lt]: HoraSaida },
        HoraSaida: { [Op.gt]: HoraEntrada }
    } });
    if (conflict) return res.status(409).json({ erro: "Este horário já está reservado para o laboratório." });

    const quantities = new Map();
    for (const item of equipamentos) {
        const id = Number(item?.IdEquip);
        const quantity = Number(item?.Quantidade);
        if (!Number.isInteger(quantity) || quantity < 0 || (quantity > 0 && (!Number.isInteger(id) || id < 1))) {
            return res.status(400).json({ erro: "Informe quantidades válidas para os equipamentos." });
        }
        if (quantity > 0) quantities.set(id, (quantities.get(id) || 0) + quantity);
    }
    const equipmentIds = [...quantities.keys()];
    const selectedEquipment = equipmentIds.length
        ? await Equipamento.findAll({
            where: { IdEquip: { [Op.in]: equipmentIds } },
            include: [{ model: DiasDispo, through: { attributes: [] } }]
        })
        : [];
    if (selectedEquipment.length !== equipmentIds.length) {
        return res.status(404).json({ erro: "Um dos equipamentos selecionados não foi encontrado." });
    }

    const requestedEquipmentReservationId = Number(req.body?.IdReservaEquip);
    const linkedEquipmentReservation = requestedEquipmentReservationId
        ? await ReservaEquipamento.findOne({ where: { IdReservaEquip: requestedEquipmentReservationId, IdUser: req.mobileUser.IdUser } })
        : await findLinkedEquipmentReservation(reservation, req.mobileUser.IdUser);
    if (requestedEquipmentReservationId && !linkedEquipmentReservation) {
        return res.status(404).json({ erro: "A reserva de equipamentos associada não foi encontrada." });
    }

    for (const item of selectedEquipment) {
        if (
            (item.HoraEntrada && HoraEntrada < timeValue(item.HoraEntrada)) ||
            (item.HoraSaida && HoraSaida > timeValue(item.HoraSaida))
        ) return res.status(400).json({ erro: "O horário está fora da disponibilidade de " + item.NomeEquip + "." });
        const days = item.DiasDispos || [];
        const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
        if (days.length && !days.some((day) => normalizeText(day.Dia).startsWith(weekday))) {
            return res.status(400).json({ erro: item.NomeEquip + " não está disponível neste dia da semana." });
        }
        if (quantities.get(Number(item.IdEquip)) > Number(item.Quantidade || 0)) {
            return res.status(409).json({ erro: "A quantidade solicitada de " + item.NomeEquip + " excede o estoque total." });
        }
    }

    if (equipmentIds.length) {
        const reservationsForDate = await ReservaEquipamento.findAll({ where: { DataReserva } });
        const idsForDate = reservationsForDate.map((item) => item.IdReservaEquip);
        const bookedItems = idsForDate.length ? await ReservaEquipamentoItem.findAll({
            where: { IdEquip: { [Op.in]: equipmentIds }, IdReservaEquip: { [Op.in]: idsForDate } }
        }) : [];
        const reservationsById = new Map(reservationsForDate.map((item) => [String(item.IdReservaEquip), item]));
        const alreadyBooked = new Map();
        for (const item of bookedItems) {
            if (String(item.IdReservaEquip) === String(linkedEquipmentReservation?.IdReservaEquip)) continue;
            const other = reservationsById.get(String(item.IdReservaEquip));
            if (other && HoraEntrada < timeValue(other.HoraSaida) && HoraSaida > timeValue(other.HoraEntrada)) {
                const id = Number(item.IdEquip);
                alreadyBooked.set(id, (alreadyBooked.get(id) || 0) + Number(item.Quantidade || 0));
            }
        }
        for (const item of selectedEquipment) {
            const id = Number(item.IdEquip);
            const available = Math.max(Number(item.Quantidade || 0) - (alreadyBooked.get(id) || 0), 0);
            if (quantities.get(id) > available) {
                return res.status(409).json({ erro: "Quantidade indisponível para " + item.NomeEquip + ".", quantidadeDisponivel: available });
            }
        }
    }

    const transaction = await sequelize.transaction();
    try {
        let equipmentReservation = linkedEquipmentReservation;
        await reservation.update({ DataReserva, HoraEntrada, HoraSaida, QuantidadePessoas: pessoas }, { transaction });
        if (equipmentIds.length) {
            if (equipmentReservation) {
                await equipmentReservation.update({ DataReserva, HoraEntrada, HoraSaida }, { transaction });
                await ReservaEquipamentoItem.destroy({ where: { IdReservaEquip: equipmentReservation.IdReservaEquip }, transaction });
            } else {
                equipmentReservation = await ReservaEquipamento.create({
                    IdUser: req.mobileUser.IdUser, DataReserva, HoraEntrada, HoraSaida
                }, { transaction });
            }
            await ReservaEquipamentoItem.bulkCreate(selectedEquipment.map((item) => ({
                IdReservaEquip: equipmentReservation.IdReservaEquip,
                IdEquip: item.IdEquip,
                Quantidade: quantities.get(Number(item.IdEquip))
            })), { transaction });
        } else if (equipmentReservation) {
            await ReservaEquipamentoItem.destroy({ where: { IdReservaEquip: equipmentReservation.IdReservaEquip }, transaction });
            await equipmentReservation.destroy({ transaction });
            equipmentReservation = null;
        }
        await reservation.update({ IdReservaEquip: equipmentReservation?.IdReservaEquip || null }, { transaction });
        await transaction.commit();
        return res.json({ ...reservation.toJSON(), IdReservaEquip: equipmentReservation?.IdReservaEquip || null });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
    }
}));

router.put("/reservas/equipamentos/:id", asyncRoute(async (req, res) => {
    const { IdEquip, DataReserva, HoraEntrada, HoraSaida, Quantidade } = req.body || {};
    const idEquip = Number(IdEquip);
    const quantity = Number(Quantidade);
    if (!idEquip || !validDate(DataReserva) || !validWindow(HoraEntrada, HoraSaida) || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ erro: "Preencha equipamento, data, horários e quantidade corretamente." });
    }
    const reservation = await ReservaEquipamento.findOne({
        where: { IdReservaEquip: req.params.id, IdUser: req.mobileUser.IdUser }
    });
    if (!reservation) return res.status(404).json({ erro: "Reserva não encontrada." });
    if (reservation.Concluida) return res.status(409).json({ erro: "Uma reserva concluída não pode ser editada." });
    const currentItem = await ReservaEquipamentoItem.findOne({ where: { IdReservaEquip: reservation.IdReservaEquip } });
    if (!currentItem) return res.status(404).json({ erro: "O equipamento desta reserva não foi encontrado." });
    const equipment = await Equipamento.findByPk(idEquip, { include: [{ model: DiasDispo, through: { attributes: [] } }] });
    if (!equipment) return res.status(404).json({ erro: "Equipamento não encontrado." });
    if ((equipment.HoraEntrada && HoraEntrada < timeValue(equipment.HoraEntrada)) || (equipment.HoraSaida && HoraSaida > timeValue(equipment.HoraSaida))) {
        return res.status(400).json({ erro: "O horário está fora do período de disponibilidade do equipamento." });
    }
    const days = equipment.DiasDispos || [];
    if (days.length) {
        const weekday = diaSemana[new Date(DataReserva + "T00:00:00.000Z").getUTCDay()];
        if (!days.some((item) => normalizeText(item.Dia).startsWith(weekday))) {
            return res.status(400).json({ erro: "O equipamento não está disponível neste dia da semana." });
        }
    }
    const dayReservations = await ReservaEquipamento.findAll({ where: { DataReserva } });
    const reservationIds = dayReservations.map((item) => item.IdReservaEquip);
    const bookedItems = reservationIds.length ? await ReservaEquipamentoItem.findAll({
        where: { IdEquip: idEquip, IdReservaEquip: { [Op.in]: reservationIds } }
    }) : [];
    const byId = new Map(dayReservations.map((item) => [String(item.IdReservaEquip), item]));
    const alreadyReserved = bookedItems.reduce((total, item) => {
        if (String(item.IdReservaEquip) === String(reservation.IdReservaEquip)) return total;
        const other = byId.get(String(item.IdReservaEquip));
        if (!other) return total;
        return total + (HoraEntrada < timeValue(other.HoraSaida) && HoraSaida > timeValue(other.HoraEntrada) ? Number(item.Quantidade || 0) : 0);
    }, 0);
    const available = Math.max(Number(equipment.Quantidade || 0) - alreadyReserved, 0);
    if (quantity > available) return res.status(409).json({ erro: "Quantidade indisponível para este horário.", quantidadeDisponivel: available });

    const transaction = await sequelize.transaction();
    try {
        await reservation.update({ DataReserva, HoraEntrada, HoraSaida }, { transaction });
        await currentItem.update({ IdEquip: idEquip, Quantidade: quantity }, { transaction });
        await transaction.commit();
        return res.json({ ...reservation.toJSON(), IdEquip: idEquip, Quantidade: quantity });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
    }
}));

router.post("/reservas/laboratorios/:id/concluir", asyncRoute(async (req, res) => {
    const descricao = String(req.body?.Descricao || "").trim();
    if (descricao.length < 10 || descricao.length > 20000) {
        return res.status(400).json({ erro: "Escreva um relatório com pelo menos 10 caracteres (máximo 20.000)." });
    }
    const reservation = await ReservaLaboratorio.findOne({
        where: { IdReservaLab: req.params.id, IdUser: req.mobileUser.IdUser }
    });
    if (!reservation) return res.status(404).json({ erro: "Reserva não encontrada." });
    if (reservation.Concluida) return res.status(409).json({ erro: "Esta reserva já foi concluída." });

    const equipmentReservation = await findLinkedEquipmentReservation(reservation, req.mobileUser.IdUser);
    const transaction = await sequelize.transaction();
    try {
        await reservation.update({
            Concluida: true,
            IdReservaEquip: equipmentReservation?.IdReservaEquip || null
        }, { transaction });
        if (equipmentReservation) await equipmentReservation.update({ Concluida: true }, { transaction });
        const report = await Relatorio.create({
            IdUser: req.mobileUser.IdUser,
            IdReservaLab: reservation.IdReservaLab,
            IdReservaEquip: equipmentReservation?.IdReservaEquip || null,
            Descricao: descricao
        }, { transaction });
        await transaction.commit();
        return res.status(201).json({ mensagem: "Reserva concluída e relatório salvo.", relatorio: report });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
    }
}));

router.post("/reservas/equipamentos/:id/concluir", asyncRoute(async (req, res) => {
    const descricao = String(req.body?.Descricao || "").trim();
    if (descricao.length < 10 || descricao.length > 20000) {
        return res.status(400).json({ erro: "Escreva um relatório com pelo menos 10 caracteres (máximo 20.000)." });
    }
    const reservation = await ReservaEquipamento.findOne({
        where: { IdReservaEquip: req.params.id, IdUser: req.mobileUser.IdUser }
    });
    if (!reservation) return res.status(404).json({ erro: "Reserva não encontrada." });
    if (reservation.Concluida) return res.status(409).json({ erro: "Esta reserva já foi concluída." });

    const labReservation = await findLinkedLaboratoryReservation(reservation, req.mobileUser.IdUser);
    const transaction = await sequelize.transaction();
    try {
        await reservation.update({ Concluida: true }, { transaction });
        if (labReservation) await labReservation.update({
            Concluida: true,
            IdReservaEquip: reservation.IdReservaEquip
        }, { transaction });
        const report = await Relatorio.create({
            IdUser: req.mobileUser.IdUser,
            IdReservaLab: labReservation?.IdReservaLab || null,
            IdReservaEquip: reservation.IdReservaEquip,
            Descricao: descricao
        }, { transaction });
        await transaction.commit();
        return res.status(201).json({ mensagem: "Reserva concluída e relatório salvo.", relatorio: report });
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
    }
}));

router.delete("/reservas/laboratorios/:id", asyncRoute(async (req, res) => {
    const reservation = await ReservaLaboratorio.findOne({
        where: { IdReservaLab: req.params.id, IdUser: req.mobileUser.IdUser }
    });
    if (!reservation) {
        return res.status(404).json({ erro: "Reserva não encontrada." });
    }
    if (reservation.Concluida) return res.status(409).json({ erro: "Uma reserva concluída não pode ser cancelada." });
    const equipmentReservation = await findLinkedEquipmentReservation(reservation, req.mobileUser.IdUser);
    const transaction = await sequelize.transaction();
    try {
        if (equipmentReservation) {
            await ReservaEquipamentoItem.destroy({ where: { IdReservaEquip: equipmentReservation.IdReservaEquip }, transaction });
            await equipmentReservation.destroy({ transaction });
        }
        await reservation.destroy({ transaction });
        await transaction.commit();
    } catch (error) {
        if (!transaction.finished) await transaction.rollback();
        throw error;
    }
    return res.json({ mensagem: "Reserva cancelada." });
}));

router.delete("/reservas/equipamentos/:id", asyncRoute(async (req, res) => {
    const reservation = await ReservaEquipamento.findOne({
        where: { IdReservaEquip: req.params.id, IdUser: req.mobileUser.IdUser }
    });
    if (!reservation) {
        return res.status(404).json({ erro: "Reserva não encontrada." });
    }
    if (reservation.Concluida) return res.status(409).json({ erro: "Uma reserva concluída não pode ser cancelada." });

    const transaction = await sequelize.transaction();
    try {
        await ReservaEquipamentoItem.destroy({
            where: { IdReservaEquip: reservation.IdReservaEquip },
            transaction
        });
        await reservation.destroy({ transaction });
        await transaction.commit();
        return res.json({ mensagem: "Reserva cancelada." });
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}));

module.exports = router;




