/*
  ORIGIN Clip Automation - Premiere Pro ExtendScript
  Reads job JSON from ORIGIN_JOB_PATH and performs:
  - open project
  - locate sequence
  - import clip
  - insert clip after logo intro
  - trim to EDL
  - set text layer (optional)
  - export via AME preset

  NOTE: This is a functional template. Depending on Premiere version,
  you may need to adjust API calls for sequence access and export.
*/

function readJob(pathStr) {
  var file = new File(pathStr);
  if (!file.exists) {
    throw new Error('Job file not found: ' + pathStr);
  }
  file.open('r');
  var content = file.read();
  file.close();
  return JSON.parse(content);
}

function main() {
  var jobPath = $.getenv('ORIGIN_JOB_PATH');
  if (!jobPath) {
    throw new Error('ORIGIN_JOB_PATH not set');
  }
  var job = readJob(jobPath);

  if (!app || !app.project) {
    throw new Error('Premiere Pro project API not available');
  }

  if (job.projectPath && app.openDocument) {
    app.openDocument(job.projectPath);
  }

  var project = app.project;
  if (!project) {
    throw new Error('Project not available');
  }

  // Import clip to root bin
  var importResult = project.importFiles([job.clipPath], false, project.rootItem, false);
  if (!importResult) {
    $.writeln('Import failed for clip: ' + job.clipPath);
  }

  // Find sequence by name
  var targetSequence = null;
  for (var i = 0; i < project.sequences.numSequences; i++) {
    var seq = project.sequences[i];
    if (seq.name === job.sequenceName) {
      targetSequence = seq;
      break;
    }
  }
  if (!targetSequence) {
    throw new Error('Sequence not found: ' + job.sequenceName);
  }

  // Insert clip after logo intro
  var videoTrack = targetSequence.videoTracks[0];
  var audioTrack = targetSequence.audioTracks[0];

  var clipItem = project.rootItem.children[project.rootItem.children.numItems - 1];
  var startTime = job.logoIntroSec;

  if (videoTrack && clipItem) {
    videoTrack.insertClip(clipItem, startTime);
  }
  if (audioTrack && clipItem) {
    audioTrack.insertClip(clipItem, startTime);
  }

  // Apply in/out trim
  var trackItem = videoTrack.clips[videoTrack.clips.numItems - 1];
  if (trackItem) {
    trackItem.inPoint = job.edl.startSec;
    trackItem.outPoint = job.edl.endSec;
  }

  // Set text layer if enabled
  if (job.burnedInCaptions && job.textLayerName && job.captionText) {
    for (var t = 0; t < targetSequence.videoTracks.numTracks; t++) {
      var vTrack = targetSequence.videoTracks[t];
      for (var c = 0; c < vTrack.clips.numItems; c++) {
        var vClip = vTrack.clips[c];
        if (vClip.name === job.textLayerName && vClip.components && vClip.components.numItems > 0) {
          // Modify the first text component parameter if present
          var comp = vClip.components[0];
          for (var p = 0; p < comp.properties.numItems; p++) {
            var prop = comp.properties[p];
            if (prop && prop.displayName && prop.displayName.toLowerCase().indexOf('text') !== -1) {
              prop.setValue(job.captionText, true);
              break;
            }
          }
        }
      }
    }
  }

  // Queue export in AME
  if (app.encoder) {
    app.encoder.launchEncoder();
    app.encoder.encodeSequence(
      targetSequence,
      job.exportPath,
      job.exportPresetPath,
      0,
      1
    );
    app.encoder.startBatch();
  } else {
    throw new Error('Adobe Media Encoder not available');
  }
}

try {
  main();
} catch (e) {
  $.writeln('ORIGIN automation error: ' + e.message);
  throw e;
}
