# Settings and connections

*Menu: Settings › Settings and connections*

## What it does

The Settings screen holds the project file buttons, the chart colours, and the optional connections to outside services: OpenAlex (search and import records) and an AI model (polish the wording of the methods text). BiblioVALOR runs on your computer and works fully offline. Each connection stays off until you turn it on here.

## Project file

**Save project** downloads one file with records, settings, notes, weights and the edits made to maps and labels. **Open project** opens one. The project file never contains connection keys. See [Project screen](project.md).

## Chart colours

Choose the colour set for clusters in every chart and map: BiblioVALOR (crimson first, the default), Colour-blind safe: Okabe–Ito, Colour-blind safe: Tol muted, or Prints in greyscale: viridis. See [Figures and tables](figures-and-tables.md).

## OpenAlex (search and import records)

OpenAlex is a free, open index of scholarly works. When this is on, the [Upload](upload.md) screen can search it and import the results.

1. Tick **Use OpenAlex**.
2. Optionally type **Your email**. OpenAlex asks for an email so it can contact heavy users, and gives faster, more reliable service to requests that include one.
3. Optionally type an **OpenAlex API key**, if you have one, for higher daily limits.
4. Press **Test the connection**. A working connection reports how many works OpenAlex found for a test search.
5. Press **Go to Upload** to search.

Searches go from your computer to api.openalex.org only when you press Count or Import on the Upload screen.

## AI writing assistant (optional)

The [Report](report.md) screen always writes the methods text itself, offline. If you set up a model here, it can also polish that text. Only the methods text is sent, never your records.

1. Tick **Use an AI model**.
2. Choose the **Service**:
   - **Claude (Anthropic API, your own key)**;
   - **OpenAI-compatible**: OpenAI, or a model on your own computer through Ollama or LM Studio.
3. **Model**: leave empty to use the default shown in the box, or type the model name your server uses (for example `llama3.1` or `qwen2.5`).
4. **Address**: for Claude, leave empty unless your organisation uses a proxy. For Ollama use `http://localhost:11434/v1`; for LM Studio, `http://localhost:1234/v1`. A local server must allow requests from the BiblioVALOR page (CORS).
5. **API key**: for Claude, a key from the Anthropic console (use is billed to your Anthropic account). A local model usually needs none.
6. **Remember the key on this computer** (on by default). Untick it to keep the key only until the page is closed.
7. Press **Test the connection**. A working connection shows the model's short reply.

## What leaves this computer

The last card summarises what is sent where, given your current settings:

- Your files and records stay in this browser, in its storage and in the project files you save.
- With OpenAlex on, your search terms and filters go to api.openalex.org when you press Count or Import.
- With the AI assistant on, the methods text (not the records) goes to the service you chose when you press Polish.
- Keys are kept only in this browser, outside the saved work and project files.

**Turn off and forget all connections** switches both off and deletes their settings and keys from this browser.

## Defaults

| Setting | Default |
| --- | --- |
| Chart colours | BiblioVALOR |
| OpenAlex | Off |
| AI model | Off; service Claude; remember key on |

## Cautions

- An API key gives access to a paid account. Do not use a shared computer to store it; untick **Remember the key on this computer** there.
- Some viewers and networks block outside requests. If a test fails, the message says why; the rest of the app is unaffected.
