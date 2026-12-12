package com.aegiron.realms;
final class ArtMemoryPolicy {
 static final long MIB=1048576L, GB=1000000000L, AUX_LIMIT=10*GB, DISK_RESERVE=GB;
 static long auxiliaryBudget(long freeBytes){return Math.max(0,Math.min(AUX_LIMIT,freeBytes-DISK_RESERVE));}
 static long diskFirstBudget(long freeBytes){return Math.max(0,freeBytes-2*GB);}
 static double gpuBudgetGiB(long availableMiB){return availableMiB>=4608?2.0:availableMiB>=3584?1.5:1.25;}
 static double diskHostBudgetGiB(long availableMiB){return availableMiB>=4608?2.0:availableMiB>=3072?1.5:1.0;}
 static long minimumRamMiB(String q,boolean extended){return extended?2300:("Q8".equals(q)?4500:3000);}
 static double weightBudgetGiB(long availableMiB){return availableMiB>=4608?3.5:availableMiB>=4096?3.0:availableMiB>=3072?2.0:1.5;}
 static boolean allowPrefetch(long availableMiB){return availableMiB>=5500;}
 static long weightBytes(double gib){return (long)(gib*1024*MIB);}
 static boolean useDisk(String profile,long availableMiB,String q){if("extended".equals(profile))return true;if("adaptive".equals(profile))return availableMiB<("Q8".equals(q)?5500:4000);if("performance".equals(profile))return false;throw new IllegalArgumentException("Perfil de memoria inválido");}
 static boolean stopForDisk(long used,long budget,long free){return used>budget||free<DISK_RESERVE;}
}
