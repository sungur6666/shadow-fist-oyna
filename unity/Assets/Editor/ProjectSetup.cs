// Projeyi ilk açılışta hazırlar: doku içe aktarma ayarları, boş sahne ve derleme listesi.
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ShadowFist.EditorTools
{
    public class PixelImport : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if (!assetPath.StartsWith("Assets/Resources/")) return; var t = (TextureImporter)assetImporter;
            t.textureType = TextureImporterType.Default; t.filterMode = FilterMode.Point; t.textureCompression = TextureImporterCompression.Uncompressed; t.mipmapEnabled = false;
            t.npotScale = TextureImporterNPOTScale.None; t.maxTextureSize = 4096; t.alphaIsTransparency = true; t.wrapMode = TextureWrapMode.Clamp;
        }
    }

    [InitializeOnLoad]
    public static class ProjectSetup
    {
        const string ScenePath = "Assets/Scenes/Main.unity";
        static ProjectSetup() { EditorApplication.delayCall += Prepare; }

        static void Prepare()
        {
            if (File.Exists(ScenePath) || EditorApplication.isPlayingOrWillChangePlaymode) return;
            Directory.CreateDirectory("Assets/Scenes"); var s = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single); EditorSceneManager.SaveScene(s, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) }; PlayerSettings.productName = "Shadow Fist"; AssetDatabase.SaveAssets(); Debug.Log("Shadow Fist hazır: Play düğmesine bas.");
        }
    }
}
