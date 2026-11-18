import "dotenv/config";
import app from "./app.js";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);

app.listen(port, () => {
  console.info(`Rolês API listening on port ${port}`);
});
