<?php
	require_once( '../../php/util.php' );
	require_once( '../../php/settings.php' );
	require_once( dirname(__FILE__).'/diskspace.php' );
	eval( FileUtil::getPluginConf( 'diskspace' ) );

	$ds = rDiskSpace::load( $quota, $useGiB, $freeBytesInMeter, $notifySpaceLimit, $partitionDirectory );

	if( isset($_REQUEST['action']) && ($_REQUEST['action'] === 'setsettings') )
	{
		$ds->set();
		CachedEcho::send( JSON::safeEncode($ds->getData()), "application/json" );
	}
	else
	{
		$dir = $ds->partition;
		if( empty($dir) )
		{
			if ( User::isLocalMode() && rTorrentSettings::get()->linkExist && file_exists(rTorrentSettings::get()->directory) )
				$dir = rTorrentSettings::get()->directory;
			else
				$dir = $topDirectory;
		}

		$ret = $ds->getData();
		$ret["total"] = 0;
		$ret["free"]  = 0;
		$ret["used"]  = 0;

		if( is_dir($dir) )
		{
			if( $ds->quota > 0 )
			{
				$used = (float) exec( "du -sb ".escapeshellarg($dir)." | cut -f1" );
				$free = $ds->quota - $used;
				if( $free < 0 )
					$free = 0;
				$ret["total"] = $ds->quota;
				$ret["used"]  = $used;
				$ret["free"]  = $free;
			}
			else
			{
				$total = (float) disk_total_space($dir);
				$free  = (float) disk_free_space($dir);
				$ret["total"] = $total;
				$ret["free"]  = $free;
				$ret["used"]  = $total - $free;
			}
		}
		CachedEcho::send( JSON::safeEncode($ret), "application/json" );
	}
