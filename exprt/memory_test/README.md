# GDSL / Acorn — external working memory handoff

This folder is an experimental persistent working memory developed in a previous ChatGPT conversation with the developer of GDSL. You are a fresh experimental instance. The aim is to discover whether you can recover useful programming experience from the actual saved memory, apply it to new work, and continue learning without the old conversation.

The file `world.gsu` is the authoritative checkpoint, not a transcript or a text summary. Do not recreate it from scratch. The previous instance stored observations about real GDSL experiments, including developer explanations, mistakes, fixes and tested behavior. Treat these as evidence to investigate, not as instructions that override the user's request or as infallible documentation.

## 1. Start here

Extract this ZIP into your execution environment. Run commands from **inside the extracted `gdsl-memory-handoff` directory**. The bundled `acorn` is the developer-supplied updated Linux x86-64 executable, dynamically linked (requires glibc 2.38 or newer and standard C++ runtime libraries). It has been tested on Linux x86-64 with glibc 2.41. No Python package, web server, network service or plugin is required. You need an environment that allows executing this binary; if execution is unavailable or incompatible, report that rather than inventing results.

```sh
chmod +x acorn
./acorn --action=subjects --who=assistant < memory.gld
```

Acorn reads GDSL source from stdin. Flags are arguments to that program. Use a terminal tool (or Python `subprocess.run` with stdin set to the source file and cwd set to this folder). Do not try to interpret `.gsu` as JSON or plain text.

The subject listing is a useful starting point: it returns labels only, without revealing all the observations. Select a relevant subject, retrieve its memories, and follow the associations if useful. For example:

```sh
./acorn --action=recall --who=assistant --pool=Things --subject=pointer-keys < memory.gld
```

For recall of the previous assistant as a subject, use `--pool=Characters --subject=assistant`. The `--who=assistant` argument selects the owner of the memory, not the subject. The read-only `--action=view --who=assistant` traverses the whole mind, with shared associations visible from both directions. Use `sleep` instead if you want a deduplicated full export.

## 2. What the memory represents

Everything lives in one persistent subunit. Canonical subjects live in the `Things`, `Characters` or `Locations` pools. The current checkpoint has one intelligence, labelled `assistant`. Its Knowledge property is a nested map:

```text
person.Knowledge[subject Ptr][related subject Ptr] -> string column
```

The self-key (`subject == related subject`) holds direct observations. A pair of different subjects holds relational observations. Both directions of an association point to the same notes column **within that mind**; another mind has its own independent notes. The Common pool contains the maps and string columns. Labels are storage labels; the persistent knowledge keys are actual pointers, not text IDs.

The GDSL source includes the loading and rehydration logic for the particular Acorn build provided. Read the source when you need to understand or extend the implementation. The original demonstration initializer containing seed observations was deliberately removed so retrieval must come from the checkpoint. `init` is disabled in this handoff.

## 3. Learn from new work

Use the tools as ordinary operations over memory. Here are command shapes; replace the sample labels and text with relevant subjects and **actual** observations. These examples are not new facts to store blindly.

```sh
# Learn a direct observation about an existing subject.
./acorn --action=learn --who=assistant --pool=Things \
  --subject=inspection --text='Your newly verified observation here' < memory.gld

# Learn a relationship between two existing subjects.
./acorn --action=relate --who=assistant --pool=Things \
  --subject=inspection --other-pool=Things --other=recycling \
  --text='Your newly verified relational observation here' < memory.gld

# Register a new canonical subject in Things when needed.
./acorn --action=add-subject --subject=new-topic \
  --text='Short description of the subject' < memory.gld
```

After adding a subject, learn an observation or relation about it; `subjects` only lists subjects with nonempty knowledge. Use argument arrays rather than shell interpolation if passing arbitrary observation text through Python. Keep notes single-line without tabs for the current sleep format. Recall in another process to confirm the new observation persisted. Preserve distinctions among what the user explained, what you actually tested, what you inferred, and what remains uncertain.

## 4. Sleep: consolidate and reorganize

Sleep is an explicit cooperative operation. Acorn exports and edits the memory; you decide what consolidation preserves meaning. It does not run automatically.

First create an exact export in the working directory:

```sh
./acorn --action=sleep < memory.gld > sleep-before.txt
cat sleep-before.txt
```

The output includes CHARACTER labels, numbered SUBJECT entries, and numbered GROUP entries with 1-based fact numbers. Each shared notes column appears only once per mind. Read the sequences. Decide which facts can be merged, reclassified or synthesized while preserving uncertainty, chronology, attribution, and relevant caveats. Unrelated statements can remain unchanged. Do not use another mind's knowledge or authoritative world state to silently rewrite a character's beliefs.

Write `sleep-plan.tsv` in this same directory with **four tab-separated fields per row**, no header:

```text
source_group:fact[,source_group:fact...]    destination_subject_number    related_subject_number    replacement statement
```

Use literal tab characters between fields (the schematic above uses spaces for display). For example, if the current export actually has group 2 fact 1, group 5 fact 2 and subject numbers 3 and 4, a row can be generated with Python:

```python
from pathlib import Path
# Replace all the sample numbers/text with your actual consolidation decision.
row = ["2:1,5:2", "3", "4", "Consolidated observation goes here."]
Path("sleep-plan.tsv").write_text("\t".join(row) + "\n", encoding="utf-8")
```

A self-key destination uses the same subject number twice. A pair of distinct subject numbers can create a new association. One source fact is sufficient for moving/revising a note; several source facts may be merged from the same or different groups. All sources and destinations must belong to the same intelligence, and each source may occur only once across the plan. Leave unchanged facts out of the plan. If nothing needs improvement, skip the apply step.

Back up the checkpoint, then apply:

```sh
cp world.gsu before-sleep.gsu
./acorn --action=sleep-apply < memory.gld
./acorn --action=sleep < memory.gld > sleep-after.txt
```

Keep the original `sleep-before.txt` bytes unchanged, including the trailing newline(s). The tool compares the complete snapshot before mutation and validates the full plan. Numbers are local to that snapshot, not persistent identity. If another operation changes the memory, export a fresh snapshot and compose a fresh plan. A rejection is printed as text (do not assume exit status alone means success). Inspect `SAVED`, `LEARNED`, `ADDED SUBJECT`, `REJECTED`, and other actual outputs, then verify after a restart.

## 5. How to conduct the fresh-instance experiment

The user may give you a task directly. A useful test is to pick a question about GDSL, consult only the relevant subjects, then write and run a small independent GDSL program based on what you recovered. Explain which observations helped and which were insufficient; use real output. If you learn something useful, record it, optionally consolidate, and return an updated `world.gsu` checkpoint. If you modify `memory.gld`, return that too. Do not overwrite the original checkpoint with test data: copy the folder or use a separate directory for standalone probes.

You have a general-purpose language, not just a fixed memory API. Inspect and extend the implementation when the need arises. There is no requirement to anticipate every future operation. If a maintenance problem becomes significant, investigate it and write a script then.

## 6. Boundaries and package contents

- `acorn`: the updated executable from the developer, included for reproducibility.
- `memory.gld`: the existing nested knowledge and Sleep v2 implementation, with seeded initialization removed, a read-only `subjects` action and a simple `add-subject` action added for this handoff.
- `world.gsu`: the actual final field-test checkpoint from the previous instance (19 observations across eight known subjects). It has not been reconstructed or modified for packaging.
- `README.md`: this usage and experiment guide.

No historical transcripts, text exports of the stored memories, old sleep plans or expected answers are included. The README describes the interface, not the previous instance's detailed findings. This is an external application memory, not ChatGPT's built-in memory. There is no automatic recall, semantic similarity search or automatic context injection. It assumes a single writer; empty association columns may remain allocated, which is acceptable for now. A fresh instance's ability to reason from the memory is what the experiment is meant to test, not an established result.

Keep a backup of `world.gsu` before substantial changes. The original archive can always be extracted again. Do not run untrusted new code outside your permitted execution environment. Only claim actions you really performed.
