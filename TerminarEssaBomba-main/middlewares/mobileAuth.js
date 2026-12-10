const crypto = require("crypto");
const { Usuario } = require("../models");

const TOKEN_SECRET = process.env.SESSION_SECRET || "ReservasLabs";
const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

function createToken(user) {
    const payload = Buffer.from(JSON.stringify({
        sub: user.IdUser,
        exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS
    })).toString("base64url");

    const signature = crypto
        .createHmac("sha256", TOKEN_SECRET)
        .update(payload)
        .digest("base64url");

    return payload + "." + signature;
}

function verifyToken(token) {
    const parts = String(token || "").split(".");
    if (parts.length !== 2) return null;

    const [payload, signature] = parts;
    const expected = crypto
        .createHmac("sha256", TOKEN_SECRET)
        .update(payload)
        .digest("base64url");

    const receivedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (
        receivedBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
        return null;
    }

    try {
        const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!decoded.sub || !decoded.exp || decoded.exp <= Math.floor(Date.now() / 1000)) {
            return null;
        }
        return decoded;
    } catch (_error) {
        return null;
    }
}

async function authenticateMobile(req, res, next) {
    const authorization = req.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    const decoded = match && verifyToken(match[1]);

    if (!decoded) {
        return res.status(401).json({ erro: "Sessão inválida ou expirada. Entre novamente." });
    }

    try {
        const user = await Usuario.findByPk(decoded.sub, {
            attributes: ["IdUser", "Login", "StatusADM"]
        });

        if (!user) {
            return res.status(401).json({ erro: "Usuário não encontrado. Entre novamente." });
        }

        req.mobileUser = user;
        return next();
    } catch (error) {
        return res.status(500).json({ erro: "Não foi possível validar a sessão." });
    }
}

module.exports = { authenticateMobile, createToken };
