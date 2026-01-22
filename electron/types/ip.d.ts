declare module 'ip' {
    export function address(name?: string, family?: string): string
    export function isEqual(a: string, b: string): boolean
    export function isLoopback(addr: string): boolean
    export function isPrivate(addr: string): boolean
    export function isPublic(addr: string): boolean
    export function toBuffer(ip: string, buff?: Buffer, offset?: number): Buffer
    export function toString(buff: Buffer, offset?: number, length?: number): string
    export function fromPrefixLen(prefixLen: number, family?: string): string
    export function mask(addr: string, mask: string): string
    export function cidr(cidrString: string): string
    export function subnet(addr: string, mask: string): {
        networkAddress: string
        firstAddress: string
        lastAddress: string
        broadcastAddress: string
        subnetMask: string
        subnetMaskLength: number
        numHosts: number
        length: number
        contains(other: string): boolean
    }
    export function cidrSubnet(cidrString: string): {
        networkAddress: string
        firstAddress: string
        lastAddress: string
        broadcastAddress: string
        subnetMask: string
        subnetMaskLength: number
        numHosts: number
        length: number
        contains(other: string): boolean
    }
    export function not(addr: string): string
    export function or(a: string, b: string): string
    export function toLong(ip: string): number
    export function fromLong(long: number): string
}
