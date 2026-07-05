<?php

require_once( dirname(__FILE__).'/diskspace.php' );

eval( FileUtil::getPluginConf( $plugin["name"] ) );

$checkDir = $partitionDirectory;
if( is_null($checkDir) || ($checkDir === '') )
{
	if ( User::isLocalMode() && rTorrentSettings::get()->linkExist && file_exists(rTorrentSettings::get()->directory) )
		$checkDir = rTorrentSettings::get()->directory;
	else
		$checkDir = &$topDirectory;
}

if(!function_exists('disk_total_space') || !function_exists('disk_free_space') ||
	(disk_total_space($checkDir)===false) || (disk_free_space($checkDir)===false))
	$jResult .= "plugin.disable();";
else
{
	$ds = rDiskSpace::load( $quota, $useGiB, $freeBytesInMeter, $notifySpaceLimit, $partitionDirectory );
	$jResult.="plugin.interval = ".$diskUpdateInterval."; ";
	$jResult.= $ds->get();
	$theSettings->registerPlugin($plugin["name"],$pInfo["perms"]);
}
