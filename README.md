<p align="center">
  <img src="docs/readme-banner.svg" alt="Seedance Studio: a private desktop workspace for AI video generation" width="100%" />
</p>
<p align="center">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-111113?style=flat-square&logo=windows11&logoColor=white" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-0071E3?style=flat-square&logo=electron&logoColor=white" />
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-111113?style=flat-square&logo=next.js&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-0071E3?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Local first" src="https://img.shields.io/badge/Local--first-248A3D?style=flat-square" />
</p>

<p align="center">
  A focused Windows application for creating AI video with Seedance models.<br />
  Bring your own provider, keep your files local, and work from one clean desktop interface.
</p>

<p align="center">
  <a href="https://github.com/ACCETRA/Higgsfield-studio/releases/latest/download/Seedance-Studio-1.0.0-x64.exe">
    <img src="https://img.shields.io/badge/Download_for_Windows-0071E3?style=for-the-badge&amp;logo=windows11&amp;logoColor=white" alt="Download Seedance Studio for Windows" />
  </a>
</p>

<p align="center">
  <sub>Windows 10 or 11, 64-bit</sub>
</p>

---

## The studio, without the clutter

Seedance Studio turns a collection of generation APIs into a single desktop workflow. Write a
prompt, add visual or audio references, choose a model, and follow each render from submission to
the locally saved result.

| | Capability | What it gives you |
| :---: | --- | --- |
| ◆ | **Native desktop workspace** | A custom, window-optimized Windows interface with familiar controls and responsive panels. |
| ● | **Provider flexibility** | Generate through BytePlus ModelArk, fal.ai, or Replicate without changing your workflow. |
| ■ | **Private credential vault** | API keys are protected by the operating system and never shown again after saving. |
| ▶ | **Persistent render library** | Completed videos and their reference files remain available on your device. |
| ✦ | **Prompt toolkit** | Reusable cinematography terms and complete prompt recipes help you iterate faster. |

## What you can create

- **Text to video:** Build an original shot from a written direction.
- **Image to video:** Animate a starting frame and optionally control the ending frame.
- **Reference to video:** Guide identity, setting, movement, style, or sound with mixed references.
- **Native audio:** Use synchronized dialogue, ambience, and effects on models that support it.
- **Repeatable renders:** Reuse prompts and seeds directly from generation history.

## Provider connections

### Ready for generation

| Provider | Credential | Best fit |
| --- | --- | --- |
| **BytePlus ModelArk** | `ARK_API_KEY` | Official Seedance access and broad model coverage |
| **fal.ai** | `FAL_KEY` | Quick setup and queue-based generation |
| **Replicate** | `REPLICATE_API_TOKEN` | Straightforward hosted predictions |

### Available in the credential vault

The Connections screen can also protect credentials for OpenAI, Google AI, Runway, Luma AI,
Stability AI, Black Forest Labs, Hugging Face, and custom image or video endpoints. Vault-only
providers are labeled clearly until a generation adapter is connected to the Create screen.

## Run from source

### Requirements

- Windows 10 or Windows 11
- Node.js 22.5 or newer
- At least one supported generation-provider API key

### Desktop development

```powershell
npm install
npm run dev
```

Open **Connections**, choose a provider, and save its API key. The desktop app applies supported
credentials immediately.

### Browser-only development

```powershell
Copy-Item .env.example .env.local
npm run dev:web
```

Add a provider key to `.env.local`, then open `http://localhost:3000`.

## Build the Windows executables

```powershell
npm run dist
```

The final files are written to `release/`:

```text
release/
├── Seedance-Studio-1.0.0-x64.exe
├── Seedance-Studio-1.0.0-x64-Portable.exe
└── win-unpacked/
    └── Seedance Studio.exe
```

| Build | Purpose |
| --- | --- |
| **Installer** | Guided installation, selectable install location, Start Menu entry, and desktop shortcut support |
| **Portable** | Run directly without installing |
| **Unpacked** | Local packaging and startup testing |

> The generated executables are not publicly code-signed unless a Windows signing certificate is
> supplied during packaging. Unsigned builds may trigger an Unknown Publisher warning.

## Local storage and privacy

The application binds its internal server to the local loopback interface. Generation metadata,
references, and completed videos remain under the application data directory.

```text
Seedance Studio/
├── data/
│   └── seedance.db
└── output/
    └── <job-id>/
        ├── video.mp4
        └── refs/
```

- Desktop API keys are encrypted with the operating system&apos;s credential protection.
- The interface receives masked key status rather than the stored secret.
- Reference files do not require public hosting.
- Completed provider results are downloaded locally before temporary remote links expire.

## Project structure

```text
desktop/
├── main.cjs                  Electron main process and local server startup
├── preload.cjs               Narrow, isolated desktop bridge
└── prepare-server.cjs        Standalone Next.js packaging preparation

src/
├── app/                      Application shell and local API routes
├── components/               Generator, results, library, docs, and connections UI
└── lib/
    ├── providers/            ModelArk, fal.ai, and Replicate adapters
    ├── models.ts             Model capabilities and parameter definitions
    ├── prompts.ts            Prompt recipes and cinematography vocabulary
    ├── runner.ts             Provider polling and result retrieval
    └── store.ts              SQLite history and local media persistence
```

## Commands

| Command | Action |
| --- | --- |
| `npm run dev` | Start the desktop development app |
| `npm run dev:web` | Start only the browser development server |
| `npm run typecheck` | Validate TypeScript without emitting files |
| `npm run build` | Create the production Next.js build |
| `npm run dist:dir` | Package an unpacked Windows application |
| `npm run dist` | Build the installer and portable executable |

## Model catalog

The model catalog is data-driven. Add or update a definition in `src/lib/models.ts` and the same
capabilities automatically flow into the generation form, request validation, and API guide.

Current families include Seedance 1.0, Seedance 2.0, and preview-ready Seedance 2.5 definitions.

---

<p align="center">
  <strong>Seedance Studio</strong><br />
  <sub>Create, compare, and keep every shot.</sub>
</p>
