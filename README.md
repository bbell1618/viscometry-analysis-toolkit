# FlowLab · Viscometry explorer

[Open the live demo](https://bbell1618.github.io/viscometry-analysis-toolkit/)

An interactive way to compare shear-dependent viscosity models and identify systematic fit errors. All measurements and solution properties are synthetic.

**Try it.** Start with the Carreau sample and change **Fit model** to **Power law**. Inspect the residuals at low shear, then reduce the noise amplitude. Change **Fluid model** to generate another sample. **Export CSV** saves the active view.

## Flow curves and fitting

[rheology.ts](rheology.ts) generates 49 logarithmically spaced shear rates from 0.1 to 1,000 s⁻¹. At each rate, a seeded uniform perturbation scales viscosity within the selected ±0–20% amplitude. **New sample** advances the seed. Resetting the flow view restores seed 42.

For shear rate `g` in s⁻¹, the predicted viscosity in mPa·s is calculated as follows.

| Model | Equation | Interpretation |
| --- | --- | --- |
| Newtonian | `μ` | Constant viscosity |
| Power law | `K g^(n−1)` | Consistency K and flow index n set the slope and scale |
| Carreau | `η∞ + (η₀ − η∞) [1 + (λg)²]^((n−1)/2)` | Smooth transition between two viscosity limits |
| Cross | `η∞ + (η₀ − η∞) / [1 + (λg)^m]` | Exponent m controls the transition between limits |

All four fits use unweighted squared viscosity errors. For each candidate shape, the fit solves for the nonnegative scale and, where applicable, the high-shear offset. A grid search followed by local refinement estimates λ in 0.001–100 s, n in 0.05–1 or m in 0.05–2. Fits are approximate. With nearly flat data, several parameter sets can describe the same curve.

Residuals are observed minus fitted viscosity. RMSE is the square root of the mean squared residual. R² compares squared error with the variation about the sample mean and is undefined for a constant sample. The flow CSV includes shear rate, observed viscosity, selected fit and residual.

## Independent sweeps

- **Temperature** holds shear rate at 10 s⁻¹. The Arrhenius factor `exp[(Eₐ/R)(1/T − 1/298.15)]` scales the reference viscosity at 25 °C. Temperatures use kelvin internally, activation energy converts from kJ/mol to J/mol and R is 8.314 J/(mol·K). The sweep covers 5–55 °C every 2 °C.
- **Concentration** holds 25 °C and 10 s⁻¹. An illustrative protein solution follows `η = ηₛ exp(kc)` with solvent viscosity 1 mPa·s, coefficient k in mL/mg and concentrations from 0 to 200 mg/mL every 10 mg/mL.

These sweeps are noise-free and export the independent variable and viscosity.

## Run locally

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, including `/viscometry-analysis-toolkit/`. Run the following commands to test, type-check, build and preview the production bundle.

```sh
npm test
npm run build
npm run preview
```

This is a browser-only React and TypeScript app built with Vite. Tailwind CSS, Inter, Lucide icons and D3 scales and paths are bundled locally. Vitest covers the core calculations. No backend, credentials or external runtime services are required.

## GitHub Pages

Select **GitHub Actions** as the Pages source in repository settings. The [workflow](.github/workflows/pages.yml) tests and builds pull requests. A push to `main` or a manual run on `main` publishes `dist/` at the repository subpath.
