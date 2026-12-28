# BotSquared — FTC Team 22829

Scroll-driven robotics website using the supplied team photos and branding. Plain HTML, CSS, and JavaScript; no package installation required.

Run `npm run dev` and open http://127.0.0.1:5173. Run `npm run check` for JavaScript syntax checks, `npm test` for build and preview-server regression checks, and `npm run build` to generate the publishable site.

Robot-rendering helper checks run with `python3 -m unittest discover -s scripts/tests -p 'test_*.py'`. These exercise encoder validation and cleanup without launching Blender or changing rendered assets.

The page also works by opening `index.html` directly. It features a pinned robot-video scene, competition-day photos, a pinned lineup of all four robots, outreach stories, and a sticky navigation bar with reading progress. Scrolling remains native. Animation frames run only while scrolling or settling.

`style.css` contains the shared page layout, typography, navigation, controls, and reduced-motion defaults. Each page links its own styles alongside it. The homepage uses `home.css`, DeCode uses `decode.css`, BioBuzz uses `season.css`, and the two CDC pages share `cdc.css`.

The navigation and robot lineup support keyboards. Reduced motion and no JavaScript present the full story in a linear layout. Short screens keep the opening video pinned and show the robots in a plain grid. Reduced-motion preferences can be changed while the page is open. The About navigation link and the delayed “Learn More →” video button open `about.html`, a team introduction with a robot outline that progresses from sketch to build to competition.

The opening scene uses `assets/robot-motion-2026.mp4`, a Blender animation on pure black. A centered still of the finished robot appears in the static layout and when video is unavailable. Home-page loads begin at the top of the story; section links and back/forward cache navigation retain their destination. The video starts loading during the opening scroll and uses a fast-start MP4 with a keyframe for every frame. It slides into the viewport at a consistent size, then stays fixed while scrolling seeks through the video in either direction. Once playback finishes, scrolling continues into the team section. The video keeps its original 16:9 proportions and stays centered, using up to 90% of the viewport width or stage height. Its display width is capped at 1280 pixels, and the cutout is drawn at the video's native resolution. The pinned stage tracks the current viewport height. Reduced motion and no JavaScript retain native video controls. The preview server supports MP4 byte-range requests for seeking.

The homepage lineup rolls the four robots across one floor as the page scrolls. `script.js` sets `--d` on each `.lineup-robot`: 0 is center stage, 1 is waiting on the right and -1 has left. `--lean` tips the frame slightly as it starts and stops. If scrolling stops between two robots, the nearer one finishes parking. The names above jump to a robot, and touch screens can swipe sideways.

To add a robot, add an `article` and a matching button in the same order, update the heading, and lengthen `.lineup-moving .lineup` in `home.css`. Set these on the article:

* `--ratio` is image width divided by height, `--size` scales the robot, and `--drop` offsets empty space below the wheels.
* `--footprint` lists the corners of the floor shadow as percentages of the image.
* `--wheel-1` to `--wheel-4` place a dark patch where each wheel touches the floor. Their box is 15% wider on each side and 10% taller than the image, so a wheel at x%, y% of the image is `(x + 15) / 1.3` and `y / 1.1`. Repeat a wheel if fewer than four are visible.

Hyperion's cutout, `assets/robot-hyperion-cutout-*.webp`, is cropped from the transparent December studio render.

Direct links below the homepage opening skip the movie until the reader scrolls back toward it. While the decoder seeks, `home.css` positions the existing poster at the final pose. If you replace the movie, check the poster offsets against the new last frame and update the frame number in `script.js`.

After updating an original image or the About render, run `python3 scripts/prepare-web-media.py` with Pillow and FFmpeg installed to regenerate the checked-in WebP images and the About fast-start MP4. The About video starts loading during the Sketch stage and uses a keyframe every six frames. Viewing the static About layout needs only images.

The current BioBuzz renders use the December 12, 2026 Onshape Master Assembly. The studio views and animations share a silver frame, black hardware, red intake, pale rollers, light red turret and red 22829 plates. The robot has no temporary tape or Hyperion covers. The original export and the Blender scenes stay out of the published site.

The editable scenes are local to `output/robot-scene/dec12/`. `BioBuzz - Home.blend` contains the 192-frame, 24 fps homepage animation. `BioBuzz - Studio.blend` has cameras for the front portrait, the three-quarter portrait on the BioBuzz timeline and the three mechanism details. The two portrait originals are `assets/robot-front-2026.jpg` and `assets/biobuzz-angle.jpg`. The 1200×800 details are `assets/biobuzz-intake.webp`, `assets/biobuzz-turret.webp` and `assets/biobuzz-drivetrain.webp`. The earlier `refresh_robot_scenes.py` and `recolor_master_assembly.py` workflows refer to the October export.

The initial left-to-right movement receives 1.7 times the scroll distance per video second. The pinned scene is longer so the later turn keeps roughly its previous pace; the entrance distance stays the same across screen sizes.

The About animation uses Blender renders of the colored 2026 Master Assembly. A technical CAD sketch of the exploded opening pose reveals alongside the headline and first paragraph. Across the end of Sketch and the start of Build, scrolling dissolves the outlines into the identically positioned color render. The pose stays still until the dissolve is complete, then assembly begins. The blend follows scrolling in both directions, and a matching color still covers video seeks so reversing into Sketch does not flash a later pose. Scrolling through the second paragraph assembles the robot in stages: the outer chassis and intake side plates stay outboard while the wheels slide onto their axles, the turret deck and complete launcher seat, then the outer side assemblies (including the controls and number panels) close around the seated wheels. A brief completed-robot hold separates the build from competition; scrolling through the third turns the finished robot onto a competition field. Video progress follows scroll position directly: it holds when scrolling stops and reverses when scrolling back. The Sketch → Build → Compete indicators follow the same paragraph positions in both scroll directions. The existing diagonal text reveal, paragraph fades, and awards transitions remain in place. The former Thinking/Innovating animation and its notice stay commented out. Copy is local to `about.html`, with timing and scroll logic in `about.js`. Reduced motion, short screens, no JavaScript, and video-loading failures retain a static robot image; the accessibility layouts show the full copy in normal flow.

`scripts/robot-scene/render_about_story.py` uses the current Home scene with the `--december` option. Run Blender with `-- --december --prepare` after the script name to review previews, then `-- --december --render` to render 120 frames at 24 fps and encode the 960×600 MP4. Use one Blender process at a time. Outputs and the editable `about-robot.blend` live in `output/robot-scene/dec12/about/`; the script copies the finished video, sketch, opening color still, and poster into `assets/about-robot*`. Use `--december --transition-stills` to refresh the matched sketch/color opening pair from the prepared scene without re-rendering the animation. The original CAD and homepage scenes remain intact. CAD parent groups keep wheels, bearings, motors, belts, and launcher parts together; a verification report checks all 905 renderable parts against their original assembled transforms and all 120 poses against the camera frame. A conservative clearance check projects wheel and plate bounds onto their shared travel axis and verifies a positive gap for the full assembly path, including the six outer chassis/intake plates; plates close only after the wheels are seated. Build occupies frames 1–72 (including a settled hold), and Compete occupies frames 73–120; `about.js` uses those same boundaries. The browser seeks through the pre-rendered animation in proportion to scrolling within the Build and Compete stages, so it does not load the full CAD model. Compete uses FIRST’s official BIOBUZZ field CAD at its original physical scale, with the camera showing only the nearby tiles, perimeter, and flower. The field is oriented 30° around the robot so the central hive goals and their A-frame supports stay outside the crop. The field fades in at fixed scale through a compositor blend of identically posed robot views; wheel contact sets the floor height. Remove or move the generated `frames/` cache before rendering a changed scene; an unchanged scene can resume incomplete rendering.

Team, outreach, sponsor, and contact details are based on the supplied website source. Review these before publishing.

The Robots collection links to BioBuzz, DeCode, CDC 2025, and CDC 2026 detail pages. On DeCode, `decode-intro.js` turns #22829 into the title, then `decode.js` animates the green ball from the title into the team photo and runs the classroom and tournament galleries. The story and all 25 match results remain readable without JavaScript. Detail pages recover to readable content if their scripts fail to load. Reduced motion and viewports too short for pinned content use a linear layout.

### BioBuzz and Atmospheric Entry

The BioBuzz card on `robots.html` uses the front studio portrait rendered with the five smoke volumes disabled. `robots.js` draws moving smoke behind the robot and stirs it when the pointer moves. The animation pauses offscreen and in hidden tabs. Reduced motion and JavaScript-free previews show the clean portrait. If the camera or assembly changes, regenerate `assets/biobuzz-smoke-mask.webp` from the same front view using the inverse of the robot's alpha with the room and floor hidden.

On `biobuzz.html`, `biobuzz-swarm.js` draws the seven-cell emblem and reshapes its particles into the live heading over 2.85 seconds. Clicking, pressing a key or scrolling skips the intro. The first scroll also advances the film. Visitors who follow a section link, use Back or Forward, or enable reduced motion or data saver bypass the intro.

Native scroll controls the paused movie in both directions. The shared scroll hint fades with the opening title. The page reveals Hyperion’s name once the final frame loads and holds that frame for a quarter of the stage height as you scroll. Direct links below the opening use the full-size final still until a visitor scrolls back toward the film. Reduced motion, data saver, missing JavaScript and video errors leave the finished robot visible with a direct movie link. The season timeline keeps its pinned layout when it fits and stacks events on narrow or short screens.

The master is the 288-frame, 24 fps Blender render `atmospheric-entry.mp4`. The website uses the 1080p or 720p version under `assets/biobuzz-entry-*.mp4`. Both use H.264 with a keyframe every five frames, no B-frames and fast start. Keep the frame count and timing when replacing them. The `keys` array in `biobuzz.js` pairs scroll positions with one-based Blender frames. The WebP stills `biobuzz-meteors`, `biobuzz-descent` and `biobuzz-field` are frames 1, 106 and 288. Keep the texture and field credits near the end of the page.

Inside BioBuzz uses a separate 1152×768 studio render, `assets/biobuzz-mechanisms.mp4`. The camera moves in from the three-quarter view and stops at the intake, turret and rear frame. Scrolling or selecting a mechanism heading moves to that view. In the 30 fps movie those views are frames 24, 56 and 104, counting from zero. The local Blender script and frames are under `output/robot-scene/dec12/mechanisms/`. The movie loads as the section approaches. Short screens, reduced motion, data saver, slow connections reported by the browser, video errors and JavaScript-free visits use the three original stills.

The BioBuzz story and timeline use photos from the December 5, 2026 L.A. Matheson Qualifier. The Kickoff panel uses `assets/biobuzz-logo.png`, the full-color vertical BIOBUZZ logo from [FIRST’s season brand downloads](https://www.firstinspires.org/resources/library/season-brand-downloads). Keep the page marked `noindex` and out of `sitemap.xml` until the copy is final.

The qualifier WebPs in `assets/matheson-2026/` come from the team's `B^2 Qualifiers` folder. Each filename ends with the output width in pixels. To replace a photo, apply EXIF orientation, resize proportionally, and export without metadata at WebP quality 86. The originals stay outside the public site.

| Page | Asset names | Original IMG numbers in order |
| --- | --- | --- |
| Home | team, jersey | 2530, 2628 |
| Home and BioBuzz | match, pit, drivers, hyperion | 2551, 2561, 2655, 2650 |
| Home and Team | stands, hall | 2534, 2646 |
| Home and Outreach | knotbot | 2586 |
| Home and About | pit-visit | 2615 |

The homepage photo slider loops in both directions. To add, remove or reorder photos, edit the `<figure>` elements in `.slider-track` in `index.html`. The count and the loop update themselves. The photos drift slowly while they are on screen, wait five seconds after a visitor moves them, and stop with the pause button. With reduced motion they start paused. The speed is set in `drift()` in `script.js`. Keep each image's real `width` and `height`, because the slider sizes each photo from them.

The homepage’s “Meet the team →” link and the Team navigation link open `team.html`. The supplied group photo leads the page, beside five department cards that fill its height. Each plus button expands a panel across the photo-and-cards area, showing the department’s members in the photo area while every department title and control stays in its original position. The same button or Escape closes it; pressing the button during closing reopens from its current size. Another department’s plus switches the members. The group photo stays rendered beneath the solid expanded surface, so closing reveals it continuously. Spotlight controls highlight each department’s members in the group photo. The roster uses the names, roles, and portraits from the original supplied website; members without portraits use initials. The cards stack below the photo on smaller screens, and JavaScript-free viewing retains the descriptions and full roster without inactive controls.

## Editing the Outreach journey

Links to Community projects, awards, and contact leave the map video unloaded until the visitor returns to the map. Opening the map or a camera chapter starts buffering immediately. The static chapters keep their original stills for reduced motion, short screens, disabled JavaScript, and video failures.

The opening of `outreach.html` starts at eye height facing Killarney Secondary’s main entrance. A wheel gesture, vertical swipe, or arrow key moves one stop at a time. The camera rises above the school, passes KNOTbot and Metro Vancouver, then pulls back to Canada and Earth. Each view holds until the next gesture. Chapter links jump directly to their views. The chapter copy, logos, links, venue pins, and event results are HTML. The media and camera projections are packaged with the site, including for direct file previews.

- **Change a caption or photo.** Edit the `.journey-copy` inside the relevant chapter. For example, add `<p>Our next workshop is open to other FTC teams.</p>` to that block when the team has a workshop to announce. Use regular `<img src="assets/…" alt="…">` or `<a href="…">` elements for photos and links. The same content appears in the animated and static layouts.
- **Add an event at an existing venue.** Add one `<li>` to that venue’s list, following the entry below. Both Surrey events already share the L.A. Matheson Secondary pin. A new event there needs only a list entry.

  ```html
  <li>
    <a href="https://ftc-events.firstinspires.org/2025/CABCSUQ/awards">L.A. Matheson Qualifier ↗</a>
    <small>December 2025 · Reach Award</small>
  </li>
  ```

- **Add a chapter overlay.** Duplicate a journey article in scroll order and give it a unique ID. Set its navigation label in `data-nav` and list its camera positions in `data-stops`, separated by spaces. Replace the copy. Reuse the nearest chapter’s still for the static layout. The navigation link is generated automatically.
- **Add a competition venue.** Duplicate a section inside `.journey-venues`. Set a unique HTML `id`, the short pin label in `data-venue`, and WGS84 decimal degrees in `data-lon` and `data-lat`. Update the heading and event list. The website projects the endpoint and draws its arc from Killarney in both camera framings. Check that a new destination lies within the Metro Vancouver frame. Routes appear in section order at the Metro Vancouver stop. Select a pin to show its events. Add Cross-District events when the team confirms attendance and the host campus.
- **Set the camera stops.** Chapters follow article order. The bundled camera positions are `school`, `overhead`, `sister`, `metro`, `canada`, and `world`. A chapter link opens the first position listed on its article.

### Rebuilding the geographic media

The checked-in media are ready for the normal site build. To change the camera or imagery, use Blender, FFmpeg, and a Python environment with Pillow, NumPy, and Rasterio. Choose a fresh temporary directory for a changed render so previously rendered frames cannot be mistaken for new ones.

```sh
map_work=$(mktemp -d)
python scripts/outreach-map/prepare_imagery.py "$map_work"
for framing in wide portrait; do
  blender -b --python-exit-code 1 -P scripts/outreach-map/render.py -- "$map_work" "$map_work/frames" --format "$framing" --stills
done
# Review the five stills in each framing before rendering the full flight.
for framing in wide portrait; do
  blender -b --python-exit-code 1 -P scripts/outreach-map/render.py -- "$map_work" "$map_work/frames" --format "$framing"
done
python scripts/outreach-map/package_media.py "$map_work/frames"
```

The opening camera stands about 1.7 m above the modeled ground. Its position is estimated from the entrance on [Killarney’s website](https://www.vsb.bc.ca/killarney) and [Arnold C’s southwest entrance photograph](https://commons.wikimedia.org/wiki/File:Killarney_Secondary_School_southwest_entrance.jpg). The renderer projects the photograph onto the entrance surfaces and uses the City’s [building footprints and roof heights](https://opendata.vancouver.ca/explore/dataset/building-footprints-2009/) for the rise. The camera joins the overhead flight at frame 156. To review the lift separately, add `--first 0 --last 156 --step 26` to a render command. `--metal` enables rendering on a compatible Mac GPU.

The school and venue coordinates use the [BC Address Geocoder](https://geocoder.api.gov.bc.ca/). The source layers are the City of Vancouver’s 2022 orthophotos, two August 2024 Copernicus Sentinel-2 acquisitions, NASA GIBS regional imagery, and NASA Earth Observatory’s July Blue Marble. The renderer exports the held Metro Vancouver camera matrix and the campus position throughout the opening. Keep both camera exports paired with their matching MP4s. Each MP4 contains a 60 fps outward flight followed by the same camera samples in reverse. The video plays between adjacent camera stops in the requested direction. Input during that move is discarded, including the momentum tail of a trackpad gesture. The school pin tracks the displayed video frame, and the venue blips appear during the Metro Vancouver hold. Chapter stills support the static layout and initial poster. Recheck the school, route endpoints, and Earth framing on desktop and mobile after changing the flight.

## GitHub Pages

The organization site repository is `BotSquared22829/botsquared22829.github.io` and its address is https://botsquared22829.github.io/.

The `Publish website` workflow checks, tests, and builds each push to `main`, then publishes when the repository is public and Pages is configured to use GitHub Actions. `npm run build` produces `_site/` containing all HTML pages and their referenced assets. The build discovers page, stylesheet, and media dependencies, and fails on missing files before replacing a previous successful build. Content-based CSS and JavaScript URL versions prevent browsers from reusing stale code after updates. Local server code and robot rendering scripts are excluded from the published website.

The build embeds page setup scripts marked `<script data-inline src="page.js" defer></script>` in place. Keep these tags after the footer so all the elements they need are available before setup runs. The source pages still load their scripts directly for local previews. Use ordinary script tags for shared code that can be cached across pages.

GitHub Free requires a public repository for Pages. In repository Settings → Pages, select **GitHub Actions** as the source. The workflow can also be run manually from the Actions tab.

The field source is FIRST’s [BIOBUZZ field CAD, STEP v26-27.2](https://ftc-resources.firstinspires.org/ftc/field) (September 15, 2026). Download the STEP archive linked there and extract `field-cad-step.step` into `output/robot-scene/field-cad/`. Run `scripts/robot-scene/convert_field_cad.py` with CadQuery 2.6/OCP before preparing the About scene. The converter preserves the assembly geometry and colors, handles repeated instance names, converts millimeters to meters, and tessellates at 0.35 mm tolerance. The source is Y-up; the glTF importer handles the conversion to Blender’s Z-up. `scripts/robot-scene/about_field.py` places the full field without resizing it and checks the 36 floor tiles, floor dimensions, wheel contact, and clearance from the rear wall. Source provenance and hashes are recorded in `scripts/robot-scene/field-cad-source.json`; generated geometry and verification reports remain in the ignored output directory.
