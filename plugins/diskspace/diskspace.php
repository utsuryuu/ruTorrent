<?php

require_once( dirname(__FILE__).'/../../php/cache.php' );

class rDiskSpace
{
	public $hash = "diskspace.dat";
	public $quota = null;		  // quota in bytes, use full disk when 0
	public $useGiB = null;		// use binary (GiB) units when true
	public $freeBytesInMeter = null;// meter shows free space when true
	public $notify = null;		// low space warning threshold
	public $partition = null;	// directory to monitor

	static public function load( $defQuota = null, $defUseGiB = false, $defFreeInMeter = false, $defNotify = 0, $defPartition = null )
	{
		$cache = new rCache();
		$obj = new rDiskSpace();
		$cache->get($obj);
		if( is_null($obj->quota) )            $obj->quota            = $defQuota;
		if( is_null($obj->useGiB) )           $obj->useGiB           = $defUseGiB;
		if( is_null($obj->freeBytesInMeter) ) $obj->freeBytesInMeter = $defFreeInMeter;
		if( is_null($obj->notify) )           $obj->notify           = $defNotify;
		if( is_null($obj->partition) )        $obj->partition        = $defPartition;
		return( $obj );
	}

	public function store()
	{
		$cache = new rCache();
		return( $cache->set($this) );
	}

	public function set()
	{
		if( isset($_REQUEST['quota']) )
		{
			$q = (float) $_REQUEST['quota'];
			if( $q >= 0 )
				$this->quota = $q;
		}
		if( isset($_REQUEST['useGiB']) )
			$this->useGiB = ($_REQUEST['useGiB'] === '1') || ($_REQUEST['useGiB'] === 'true');
		if( isset($_REQUEST['freeBytesInMeter']) )
			$this->freeBytesInMeter = ($_REQUEST['freeBytesInMeter'] === '1') || ($_REQUEST['freeBytesInMeter'] === 'true');
		if( isset($_REQUEST['notify']) )
			$this->notify = (float) $_REQUEST['notify'];
		if( isset($_REQUEST['partition']) )
			$this->partition = trim( (string) $_REQUEST['partition'] );
		return( $this->store() );
	}

	public function getData()
	{
		return( array
		(
			"quota"            => (float) $this->quota,
			"useGiB"           => (bool) $this->useGiB,
			"freeBytesInMeter" => (bool) $this->freeBytesInMeter,
			"notify"           => (float) $this->notify,
			"partition"        => (string) $this->partition,
		) );
	}

	public function get()
	{
		return( "plugin.quota = ".sprintf('%.0f', $this->quota)."; ".
			"plugin.useGiB = ".($this->useGiB ? "true" : "false")."; ".
			"plugin.freeBytesInMeter = ".($this->freeBytesInMeter ? "true" : "false")."; ".
			"plugin.notify = ".sprintf('%.0f', $this->notify)."; ".
			"plugin.partition = ".json_encode( (string) $this->partition )."; " );
	}
}
