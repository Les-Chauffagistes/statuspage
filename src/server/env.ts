import "server-only";

type EnvName =
    | "UPTIME_ROBOT_API_KEY"
    | "JWT_SECRET"
    | "DATABASE_URL"
    | "REDIS_URL";

function required(name: EnvName): string {
    const value = process.env[name];
    if (!value) throw new Error(`Variable d'environnement manquante : ${name}`);
    return value;
}

export const env = {
    get uptimeRobotApiKey() { return required("UPTIME_ROBOT_API_KEY"); },
    get jwtSecret() { return required("JWT_SECRET"); },
    get databaseUrl() { return required("DATABASE_URL"); },
    /** Optionnelle : sans Redis, le cache bascule en mémoire du process. */
    get redisUrl() { return process.env.REDIS_URL || null; },
    /** Ids des utilisateurs autorisés à administrer, ex. "1,42" */
    get adminUserIds() { return process.env.ADMIN_USER_IDS ?? ""; },
};
