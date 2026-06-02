- [ ] when we have "regenerate", it should only regenerate from there. right now, it copies the message again and then regenerate it, which means we have the same message twice in the conversation. this problem is only when i regenerate a user message. when I regeneerate abot message, it works fine.
- [ ] allow the user to choose a global model separately from the model used for generation to be used to name the conversations. Currently, each conversation is called "New Chat" until the user clicks on the pencil icon to rename it.
- [ ] The bot message shows multiple times if it uses tools. for example,
  ```
  You
  6/3/2026, 1:02:22 AM

  how is today?
  Assistant
  6/3/2026, 1:02:22 AM
  (edited)

  [{"id":"chatcmpl-tool-64b3bacb234d4788817319f687b9f366","function":{"name":"get-current-time","arguments":"{"timezone":"UTC"}"}}]

  Assistant
  6/3/2026, 1:02:29 AM

  Today’s date and time (in UTC) is 2026‑06‑03 01:02:29 UTC. If you’d like the time in a specific timezone or more details, just let me know!

  Tool
  6/3/2026, 1:02:29 AM
  The current time is 2026-06-03T01:02:29.835+02:00
  ```