// Optional .env file. Variables already in the environment keep priority over
// the file. No file is the normal case (Docker), so that is not an error.
export const loadDotEnv = (): void => {
    try {
        process.loadEnvFile();
    } catch (e) {
        if (!(e instanceof Error && 'code' in e && e.code === 'ENOENT')) {
            console.error('Could not read the .env file:', e instanceof Error ? e.message : e);
        }
    }
};
