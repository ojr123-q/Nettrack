import UIKit
import Capacitor
import GameKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

/// The one screen of the app. SceneDelegate opens it. It adds the two bridges that live in this project and not in a package.
class GameViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ScoresPlugin())
        bridge?.registerPluginInstance(KeepPlugin())
    }
}

/// Endless scores on Game Center. js/board.js is the other half.
@objc(ScoresPlugin)
class ScoresPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ScoresPlugin"
    let jsName = "Scores"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ready", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "top", returnType: CAPPluginReturnPromise)
    ]
    // These two IDs must match the leaderboards made in App Store Connect
    private let boards = ["score": "lassofish.endless.score", "time": "lassofish.endless.time"]
    private var waiting: [CAPPluginCall] = []
    private var asked = false

    @objc func ready(_ call: CAPPluginCall) {
        NSLog("Lassofish: the game reached Scores") // the cloud build looks for this line
        call.resolve(["ready": true])
    }

    @objc func signIn(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let player = GKLocalPlayer.local
            if player.isAuthenticated || self.asked && self.waiting.isEmpty { // iOS shows its sign-in sheet once per launch
                call.resolve(["signedIn": player.isAuthenticated])
                return
            }
            self.waiting.append(call)
            if self.asked { return }
            self.asked = true
            player.authenticateHandler = { [weak self] sheet, _ in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    if let sheet = sheet {
                        self.bridge?.viewController?.present(sheet, animated: true)
                        return
                    }
                    let calls = self.waiting
                    self.waiting = []
                    calls.forEach { $0.resolve(["signedIn": GKLocalPlayer.local.isAuthenticated]) }
                }
            }
        }
    }

    @objc func submit(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else { return call.reject("Not signed in") }
        guard let score = call.getInt("score"), let time = call.getInt("time"), score > 0, time >= 0 else { return call.reject("Bad score") }
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [boards["score"]!]) { first in
            GKLeaderboard.submitScore(time, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [self.boards["time"]!]) { second in
                if let error = first ?? second { call.reject(error.localizedDescription) } else { call.resolve() }
            }
        }
    }

    @objc func top(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else { return call.reject("Not signed in") }
        guard let id = boards[call.getString("board") ?? "score"] else { return call.reject("No such board") }
        GKLeaderboard.loadLeaderboards(IDs: [id]) { found, error in
            guard let board = found?.first else { return call.reject(error?.localizedDescription ?? "No such board") }
            board.loadEntries(for: .global, timeScope: .allTime, range: NSRange(location: 1, length: 25)) { local, entries, _, error in
                if let error = error { return call.reject(error.localizedDescription) }
                let mine = GKLocalPlayer.local.gamePlayerID
                let row = { (e: GKLeaderboard.Entry) -> [String: Any] in
                    ["rank": e.rank, "name": e.player.displayName, "value": e.score, "me": e.player.gamePlayerID == mine]
                }
                var out: [String: Any] = ["rows": (entries ?? []).map(row)]
                if let local = local { out["me"] = row(local) }
                call.resolve(out)
            }
        }
    }
}

/// A copy of the save in the player's own iCloud, so progress outlives the app or the phone. js/native.js is the other half.
@objc(KeepPlugin)
class KeepPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "KeepPlugin"
    let jsName = "Keep"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
    ]
    private let key = "save"

    override func load() {
        // after a reinstall iCloud can answer late, and another phone can write at any time
        NotificationCenter.default.addObserver(self, selector: #selector(changed), name: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: NSUbiquitousKeyValueStore.default)
        NSUbiquitousKeyValueStore.default.synchronize()
    }

    @objc private func changed() {
        if let value = NSUbiquitousKeyValueStore.default.string(forKey: key) { notifyListeners("change", data: ["value": value]) }
    }

    @objc func get(_ call: CAPPluginCall) {
        NSLog("Lassofish: the game reached Keep") // the cloud build looks for this line
        call.resolve(["value": NSUbiquitousKeyValueStore.default.string(forKey: key) ?? ""])
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let value = call.getString("value"), value.utf8.count < 500_000 else { return call.reject("Bad save") }
        NSUbiquitousKeyValueStore.default.set(value, forKey: key)
        call.resolve()
    }
}
