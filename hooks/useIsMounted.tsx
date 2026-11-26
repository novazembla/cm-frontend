import { useCallback, useEffect, useRef } from "react";

export default function useIsMounted(): boolean {
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const mounted = useCallback(() => {
    return isMountedRef.current;
  }, []);

  return mounted();
}