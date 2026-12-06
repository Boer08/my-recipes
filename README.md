# My Dinner Recipes

## Included
- Dinner-selection home screen
- Spinach & Chickpea Curry
- Serving slider from 1 to 8
- Ingredient quantities scale from the base recipe of 4 servings
- Ingredient checklist
- Grocery list sharing by email or WhatsApp, with quantities scaled to the selected servings
- Guided cooking, one step at a time
- Guided step checklists: each instruction within a step can be ticked off individually
- Timer flashes red during the final 15 seconds
- "Before the next step" preparation prompts
- Timers for timed stages
- Alarm/vibration where the browser permits it
- Local saving of serving choice and current step
- Per-recipe notes linked to General, Ingredients, or a specific cooking step
- Notes include timestamps, can be edited/deleted, and can be exported/imported as JSON backups
- Basic offline caching

## Publish on GitHub Pages
1. Create a GitHub repository, e.g. `my-recipes`.
2. Upload all files in this folder to the repository root.
3. Go to Settings → Pages.
4. Select "Deploy from a branch".
5. Choose `main` and `/ (root)`, then Save.
6. Open the GitHub Pages address on your iPhone in Safari.
7. Use Share → Add to Home Screen.

## Add more recipes
Edit `recipes.js` and add another recipe object to the `window.RECIPES` array. Copy the curry structure as a template.

## Share a grocery list
Open **Ingredients** and tick what you already have. Under **Grocery list**, choose **Email list** or **Share via WhatsApp** to share the remaining ingredients. Choose the recipient in the app that opens.

## iPhone timer limitation
The countdown is based on an absolute end time, so it remains accurate after brief app-switching. iOS can suspend background web pages, though, so an audible alarm cannot be guaranteed if Safari/the installed web app is fully suspended or closed.


## Notes and backups
Open any recipe and choose the **Notes** tab. Select the relevant recipe section, write the observation, and save it. Notes are timestamped automatically.

Use **Download notes backup** to save a JSON file. On iPhone this can be saved to the Files app or iCloud Drive. Use **Import notes backup** later to restore or merge those notes.

This makes it possible to keep observations separate from the canonical recipe. Once you decide a note should become permanent, update the recipe in `recipes.js`.
