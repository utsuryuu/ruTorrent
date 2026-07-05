<?php

// Defaults 

$defaultMinSeedHours  = 72;	  // Minimum seed time in hours, regardless of ratio
$defaultHoursPerGB    = 5;	  // Extra seed hours for every GB over $defaultMinSizeGB
$defaultMinSizeGB     = 10;	  // Size (in GB) above which the per-GB extra time starts accruing
$defaultMaxSeedHours  = 504;	// Absolute cap on required seed time, regardless of size
$defaultRatioMin      = 0.1;	// Below this downloaded percentage of the torrent, nothing is owed
$defaultRatioMax      = 1.0;	// At or above this ratio, nothing is owed
