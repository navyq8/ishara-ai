# Ishara AI · إشارة

**Arabic arithmetic lessons with a 3D teacher.** How do you count to fourteen on ten fingers? The teacher opens eight fingers, adds two, and moves those ten units into a frame one at a time. Four more fingers finish the sum. The count stays at ten throughout the transfer.

<p align="center"><img src="docs/counting.gif" width="608" alt="An earlier Ishara classroom demonstration. A teacher counts eight plus five on both hands and moves ten units to a board before adding the final three."></p>

*An earlier recording of the 8 + 5 worked example. The interactive edition below starts with 8 + 6.*

يشرح المعلّم الجمع والطرح والضرب بالأصابع وإطار العشرة. اختر «تلميح» لتجربة خطوة واحدة، أو «عرض الحل» لمشاهدة طريقة العد كاملة. يمكنك إيقاف الحركة وسحب المؤشر للرجوع إلى أي خطوة.

## Try the classroom

Use Node.js 22.14+ and Python 3.9+. The only npm dependency is Three.js. After installation the lesson runs locally without a camera, microphone or remote service.

```sh
npm ci
npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the local classroom](http://127.0.0.1:8080). Enter **14** or **١٤** in the first exercise and press **تحقّق**. Pause during the transfer to compare the number of raised fingers with the filled squares. Switch lessons to subtract through ten or multiply equal groups.

The lesson includes nine exercises. Text, counters and answer checking stay available without WebGL. With reduced motion enabled, each explanation opens on its last frame. Use replay or the slider to examine the movement.

## How the count stays consistent

```mermaid
flowchart TD
 A["Arabic exercise"] --> B["Generate a hint or a full lesson"]
 B --> C["Compute the state at the selected time"]
 C --> D["Pose the teacher’s fingers"]
 C --> E["Fill the ten-frame"]
 C --> F["Update the Arabic caption"]
 G["Pause, replay or seek"] --> C
```

| Component | What it does |
| --- | --- |
| [Arabic exercises](web/tutor/lessons.mjs) | Generates questions, hints and solutions. Checks whole numbers in three digit systems. |
| [Motion planner](web/avatar/counting.mjs) | Turns each operation into timed steps. The same timestamp drives all ten fingers, the frame and the caption. |
| [Teacher rig](web/avatar/rig.mjs) | Builds an original articulated character in Three.js. Each finger bends at three joints with skin weights blended across the hinges. |
| [Classroom](web/classroom.mjs) | Plays, pauses and seeks through the steps. A hint stops before the answer. |

## Experimental hand controls

A separate research module explores three isolated commands, `next`, `repeat` and `help`. A fourth label, `other`, covers movements outside the vocabulary. The classroom build excludes these modules.

- [Python](ml/features.py) and [JavaScript](web/recognition/runtime.js) sample five time points, normalize each hand by palm size and produce the same 300 values per clip.
- [Training](ml/pipeline.py) averages clips within each signer before combining signers. Training, validation and testing use separate people. Validation chooses the rejection distance. Close ties are rejected.
- [Input validation](ml/data.py) checks the [sample format](ml/schema/sample-v1.schema.json), duplicate motion, consent and an independent review ledger before training.

The repository includes no participant recordings, trained weights or verified Kuwaiti signs. Counting illustrates arithmetic. Sign-language teaching would require reviewed performances and evaluation with Deaf signers.

## Verify

```sh
npm test
python3 -m unittest discover -s ml/tests -v
```

The tests check finger geometry, quantities through each exchange, Arabic answer entry, build contents, data checks and agreement between Python and JavaScript. The classifier tests use synthetic numerical fixtures. They provide no estimate of recognition accuracy.

[MIT license](LICENSE) · The build includes the Three.js license alongside the renderer.
